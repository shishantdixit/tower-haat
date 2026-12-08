using Microsoft.EntityFrameworkCore;
using TowerHaat.Application.Abstractions;
using TowerHaat.Application.Businesses;
using TowerHaat.Application.Catalog;
using TowerHaat.Application.Common;
using TowerHaat.Application.Media;
using TowerHaat.Domain.Businesses;

namespace TowerHaat.Application.Directory;

/// <summary>
/// What residents browse (C-02, C-03, C-04): every active kitchen, those that deliver to the
/// resident's society first. Others can be browsed and asked to deliver there.
/// </summary>
public sealed class DirectoryService(IAppDbContext db, ICurrentSociety society, TimeProvider time)
{
    /// <summary>Enough dish names to search a home kitchen's menu without sending a large one whole.</summary>
    public const int MaxDishes = 40;

    public async Task<DirectoryResponse> ListAsync(Guid userId, CancellationToken cancellationToken)
    {
        var societyId = RequireSociety();
        var now = IndiaTime.TimeNow(time);

        var businesses = await db.Businesses
            .Include(b => b.Photos)
            .Include(b => b.DeliveryAreas)
            .Where(b => b.Status == BusinessStatus.Active)
            .ToListAsync(cancellationToken);
        var types = await db.BusinessTypes.ToDictionaryAsync(t => t.Id, cancellationToken);
        var categories = await db.Categories.ToDictionaryAsync(c => c.Id, cancellationToken);
        var societies = await db.Societies.ToDictionaryAsync(s => s.Id, s => s.Name, cancellationToken);
        var businessIds = businesses.Select(b => b.Id).ToList();
        var menus = (await db.CatalogItems
                .Where(i => businessIds.Contains(i.BusinessId) && !i.IsHidden)
                .Select(i => new { i.BusinessId, i.Name, i.IsVeg, i.SortOrder })
                .ToListAsync(cancellationToken))
            .GroupBy(i => i.BusinessId)
            .ToDictionary(g => g.Key, g => g.OrderBy(i => i.SortOrder).ThenBy(i => i.Name).ToList());
        var requested = (await db.DeliveryRequests
                .Where(r => r.UserId == userId && r.SocietyId == societyId && r.FulfilledAt == null)
                .Select(r => r.BusinessId)
                .ToListAsync(cancellationToken))
            .ToHashSet();

        var cards = businesses
            .Select(b =>
            {
                var settings = OwnerBusinessService.Settings(b);
                var type = types[b.BusinessTypeId];
                var menu = type.OrderingEnabled ? menus.GetValueOrDefault(b.Id) ?? [] : [];
                var isOpen = b.IsOpenAt(now);
                var delivers = b.DeliversTo(societyId);
                var (charge, minimum) = b.ChargesFor(societyId);
                return new BusinessCard(
                    b.Id,
                    b.Name,
                    b.Description,
                    type.Name,
                    b.CategoryId,
                    categories[b.CategoryId].Name,
                    type.OrderingEnabled,
                    isOpen,
                    settings.OpensAt,
                    settings.ClosesAt,
                    ImageUpload.Url(b.Photos.OrderBy(p => p.SortOrder).FirstOrDefault()?.FileKey),
                    type.OrderingEnabled && delivers && isOpen && b.Hours.AcceptsOrdersAt(now),
                    minimum,
                    charge,
                    menu.Count > 0 && menu.All(i => i.IsVeg == true),
                    menu.Select(i => i.Name).Take(MaxDishes).ToList(),
                    delivers,
                    requested.Contains(b.Id),
                    societies.GetValueOrDefault(b.HomeSocietyId, string.Empty),
                    b.DeliveryAreas.Count);
            })
            .OrderByDescending(c => c.DeliversToYou)
            .ThenByDescending(c => c.IsAcceptingOrders)
            .ThenByDescending(c => c.IsOpenNow)
            .ThenBy(c => c.Name, StringComparer.OrdinalIgnoreCase)
            .ToList();

        var chips = cards
            .GroupBy(c => c.CategoryId)
            .Select(g => (Category: categories[g.Key], Count: g.Count()))
            .OrderBy(x => types[x.Category.BusinessTypeId].SortOrder)
            .ThenBy(x => x.Category.SortOrder)
            .ThenBy(x => x.Category.Name)
            .Select(x => new CategoryChip(x.Category.Id, x.Category.Name, x.Count))
            .ToList();

        return new DirectoryResponse(chips, cards);
    }

    /// <summary>Any active kitchen; owners can also preview their own before approval.</summary>
    public async Task<BusinessPage> GetAsync(Guid userId, Guid businessId, CancellationToken cancellationToken)
    {
        var societyId = RequireSociety();

        var business = await db.Businesses
            .Include(b => b.Photos)
            .Include(b => b.DeliveryAreas)
            .SingleOrDefaultAsync(b => b.Id == businessId, cancellationToken);
        var isOwner = business?.OwnerUserId == userId;
        if (business is null || (business.Status != BusinessStatus.Active && !isOwner))
        {
            throw new AppException(ErrorKind.NotFound, "This kitchen is not available.");
        }

        var type = await db.BusinessTypes.SingleAsync(t => t.Id == business.BusinessTypeId, cancellationToken);
        var category = await db.Categories.SingleAsync(c => c.Id == business.CategoryId, cancellationToken);
        var items = type.OrderingEnabled
            ? await db.CatalogItems.Where(i => i.BusinessId == business.Id && !i.IsHidden).ToListAsync(cancellationToken)
            : [];
        var sold = await SoldToday.ForBusinessAsync(db, business.Id, time, cancellationToken);
        var areaIds = business.DeliveryAreas.Select(a => a.SocietyId).Append(business.HomeSocietyId).ToList();
        var societies = await db.Societies
            .Where(s => areaIds.Contains(s.Id))
            .ToDictionaryAsync(s => s.Id, s => s.Name, cancellationToken);
        var requested = await db.DeliveryRequests.AnyAsync(
            r => r.BusinessId == business.Id && r.UserId == userId && r.SocietyId == societyId && r.FulfilledAt == null,
            cancellationToken);

        var now = IndiaTime.TimeNow(time);
        var settings = OwnerBusinessService.Settings(business);
        var isOpen = business.IsOpenAt(now);
        var delivers = business.DeliversTo(societyId);
        var (charge, minimum) = business.ChargesFor(societyId);

        return new BusinessPage(
            business.Id,
            business.Name,
            business.Description,
            type.Name,
            category.Name,
            type.OrderingEnabled,
            isOpen,
            type.OrderingEnabled && delivers && isOpen && business.Hours.AcceptsOrdersAt(now),
            settings.OpensAt,
            settings.ClosesAt,
            settings.AcceptOrdersUntil,
            minimum,
            charge,
            business.FssaiNumber,
            business.UpiId is not null,
            $"https://wa.me/{business.WhatsAppPhone.TrimStart('+')}",
            isOwner && business.Status != BusinessStatus.Active,
            business.Photos.OrderBy(p => p.SortOrder).Select(p => ImageUpload.Url(p.FileKey)!).ToList(),
            items
                .OrderBy(i => i.SortOrder).ThenBy(i => i.Name)
                .Select(i =>
                {
                    var soldToday = sold.GetValueOrDefault(i.Id);
                    return new MenuItem(
                        i.Id,
                        i.Name,
                        i.Description,
                        i.Price,
                        i.IsVeg,
                        ImageUpload.Url(i.PhotoKey),
                        i.IsSoldOut(soldToday),
                        i.RemainingToday(soldToday));
                })
                .ToList(),
            delivers,
            requested,
            societies.GetValueOrDefault(business.HomeSocietyId, string.Empty),
            business.DeliveryAreas
                .Select(a => societies.GetValueOrDefault(a.SocietyId, string.Empty))
                .Order(StringComparer.OrdinalIgnoreCase)
                .ToList());
    }

    /// <summary>An active kitchen for its public link; needs no sign-in or society.</summary>
    public async Task<PublicKitchen> GetPublicAsync(Guid businessId, CancellationToken cancellationToken)
    {
        var business = await db.Businesses
            .Include(b => b.Photos)
            .Include(b => b.DeliveryAreas)
            .SingleOrDefaultAsync(b => b.Id == businessId && b.Status == BusinessStatus.Active, cancellationToken)
            ?? throw new AppException(ErrorKind.NotFound, "This kitchen is not available.");
        var type = await db.BusinessTypes.SingleAsync(t => t.Id == business.BusinessTypeId, cancellationToken);
        var category = await db.Categories.SingleAsync(c => c.Id == business.CategoryId, cancellationToken);
        var items = type.OrderingEnabled
            ? await db.CatalogItems.Where(i => i.BusinessId == business.Id && !i.IsHidden).ToListAsync(cancellationToken)
            : [];
        var sold = await SoldToday.ForBusinessAsync(db, business.Id, time, cancellationToken);
        var areaIds = business.DeliveryAreas.Select(a => a.SocietyId).Append(business.HomeSocietyId).ToList();
        var societies = await db.Societies.Where(s => areaIds.Contains(s.Id)).ToDictionaryAsync(s => s.Id, s => s.Name, cancellationToken);
        var settings = OwnerBusinessService.Settings(business);

        return new PublicKitchen(
            business.Id,
            business.Name,
            business.Description,
            category.Name,
            societies.GetValueOrDefault(business.HomeSocietyId, string.Empty),
            business.DeliveryAreas.Select(a => societies.GetValueOrDefault(a.SocietyId, string.Empty)).Order(StringComparer.OrdinalIgnoreCase).ToList(),
            type.OrderingEnabled,
            business.IsOpenAt(IndiaTime.TimeNow(time)),
            settings.OpensAt,
            settings.ClosesAt,
            business.FssaiNumber,
            business.Photos.OrderBy(p => p.SortOrder).Select(p => ImageUpload.Url(p.FileKey)!).ToList(),
            items
                .OrderBy(i => i.SortOrder).ThenBy(i => i.Name)
                .Select(i =>
                {
                    var soldToday = sold.GetValueOrDefault(i.Id);
                    return new MenuItem(i.Id, i.Name, i.Description, i.Price, i.IsVeg, ImageUpload.Url(i.PhotoKey), i.IsSoldOut(soldToday), i.RemainingToday(soldToday));
                })
                .ToList());
    }

    /// <summary>
    /// A resident asks a kitchen to deliver to their society. Asking again changes nothing; a resident
    /// who moved society asks for the new one.
    /// </summary>
    public async Task RequestDeliveryAsync(Guid userId, Guid businessId, CancellationToken cancellationToken)
    {
        var societyId = RequireSociety();
        var business = await db.Businesses
            .Include(b => b.DeliveryAreas)
            .SingleOrDefaultAsync(b => b.Id == businessId && b.Status == BusinessStatus.Active, cancellationToken)
            ?? throw new AppException(ErrorKind.NotFound, "This kitchen is not available.");
        if (business.OwnerUserId == userId)
        {
            throw new AppException(ErrorKind.Validation, "This is your own kitchen.");
        }
        if (business.DeliversTo(societyId))
        {
            throw new AppException(ErrorKind.Conflict, $"{business.Name} already delivers to your society.");
        }

        var existing = await db.DeliveryRequests.SingleOrDefaultAsync(
            r => r.BusinessId == businessId && r.UserId == userId, cancellationToken);
        if (existing is { FulfilledAt: null } && existing.SocietyId == societyId)
        {
            return;
        }
        if (existing is not null)
        {
            db.DeliveryRequests.Remove(existing);
            await db.SaveChangesAsync(cancellationToken);
        }

        db.DeliveryRequests.Add(new DeliveryRequest(businessId, societyId, userId, time.GetUtcNow().UtcDateTime));
        await db.SaveChangesAsync(cancellationToken);
    }

    private Guid RequireSociety() =>
        society.SocietyId
        ?? throw new AppException(ErrorKind.Forbidden, "Finish signing up to see the kitchens near you.");
}
