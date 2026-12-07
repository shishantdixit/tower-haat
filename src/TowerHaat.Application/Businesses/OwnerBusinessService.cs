using System.Globalization;
using Microsoft.EntityFrameworkCore;
using TowerHaat.Application.Abstractions;
using TowerHaat.Application.Common;
using TowerHaat.Application.Media;
using TowerHaat.Application.Notifications;
using TowerHaat.Domain.Businesses;
using TowerHaat.Domain.Users;

namespace TowerHaat.Application.Businesses;

/// <summary>
/// A resident's own business: registration (B-01), profile, settings (B-02), photos, and the
/// societies it delivers to with the residents' requests for more.
/// </summary>
public sealed class OwnerBusinessService(
    IAppDbContext db, ICurrentSociety society, IFileStorage files, INotificationQueue notifications, TimeProvider time)
{
    public const int MaxNameLength = 80;
    public const int MaxDescriptionLength = 1000;
    public const decimal MaxAmount = 10_000;

    public async Task<OwnerBusinessResponse?> GetMineAsync(Guid userId, CancellationToken cancellationToken)
    {
        var business = await FindMineAsync(userId, cancellationToken);
        return business is null ? null : await ToResponseAsync(business, cancellationToken);
    }

    /// <summary>One business per owner in the MVP; it starts Pending until a platform admin approves it.</summary>
    public async Task<OwnerBusinessResponse> RegisterAsync(Guid userId, SaveBusinessRequest request, CancellationToken cancellationToken)
    {
        if (society.SocietyId is null)
        {
            throw new AppException(ErrorKind.Forbidden, "Finish signing up before you start selling.");
        }

        if (await FindMineAsync(userId, cancellationToken) is not null)
        {
            throw new AppException(ErrorKind.Conflict, "You already have a business. Edit it from My business.");
        }

        var type = await db.BusinessTypes.SingleOrDefaultAsync(t => t.Id == request.BusinessTypeId && t.IsActive, cancellationToken)
            ?? throw new AppException(ErrorKind.Validation, "Choose what kind of business you run.");
        var category = await FindCategoryAsync(type.Id, request.CategoryId, cancellationToken);
        var ownerPhone = await db.Users.Where(u => u.Id == userId).Select(u => u.Phone).SingleAsync(cancellationToken);

        var business = new Business(
            userId, society.SocietyId.Value, type, category, ToProfile(request, ownerPhone), time.GetUtcNow().UtcDateTime);
        db.Businesses.Add(business);
        await db.SaveChangesAsync(cancellationToken);

        return await ToResponseAsync(business, cancellationToken);
    }

    /// <summary>Profile edits; a rejected business goes back to Pending for another review.</summary>
    public async Task<OwnerBusinessResponse> UpdateProfileAsync(Guid userId, SaveBusinessRequest request, CancellationToken cancellationToken)
    {
        var business = await FindEditableAsync(userId, cancellationToken);
        if (request.BusinessTypeId != business.BusinessTypeId)
        {
            throw new AppException(ErrorKind.Validation, "The kind of business cannot be changed. Please contact the TowerHaat team.");
        }

        var category = await FindCategoryAsync(business.BusinessTypeId, request.CategoryId, cancellationToken);
        var ownerPhone = await db.Users.Where(u => u.Id == userId).Select(u => u.Phone).SingleAsync(cancellationToken);

        business.UpdateProfile(category, ToProfile(request, ownerPhone));
        await db.SaveChangesAsync(cancellationToken);

        return await ToResponseAsync(business, cancellationToken);
    }

    public async Task<OwnerBusinessResponse> UpdateSettingsAsync(Guid userId, BusinessSettingsRequest request, CancellationToken cancellationToken)
    {
        var business = await FindEditableAsync(userId, cancellationToken);

        var opensAt = ParseTime(request.OpensAt, "Opening time");
        var closesAt = ParseTime(request.ClosesAt, "Closing time");
        TimeOnly? until = string.IsNullOrWhiteSpace(request.AcceptOrdersUntil)
            ? null
            : ParseTime(request.AcceptOrdersUntil, "Last order time");
        var hours = new BusinessHours(opensAt, closesAt, until);

        if (until is { } cutOff && !hours.Contains(cutOff))
        {
            throw new AppException(ErrorKind.Validation, "The last order time must be within your opening hours.");
        }

        business.UpdateSettings(
            hours,
            Validate.Amount(request.MinOrderValue, "Minimum order", MaxAmount),
            Validate.Amount(request.DeliveryCharge, "Delivery charge", MaxAmount));
        await db.SaveChangesAsync(cancellationToken);

        return await ToResponseAsync(business, cancellationToken);
    }

    public async Task<OwnerBusinessResponse> SetOpenAsync(Guid userId, bool isOpen, CancellationToken cancellationToken)
    {
        var business = await FindEditableAsync(userId, cancellationToken);
        business.SetOpen(isOpen);
        await db.SaveChangesAsync(cancellationToken);
        return await ToResponseAsync(business, cancellationToken);
    }

    public async Task<PhotoResponse> AddPhotoAsync(Guid userId, Stream content, long length, CancellationToken cancellationToken)
    {
        var business = await FindEditableAsync(userId, cancellationToken);
        if (business.Photos.Count >= Business.MaxPhotos)
        {
            throw new AppException(ErrorKind.Validation, $"You can add up to {Business.MaxPhotos} photos. Remove one first.");
        }

        var (image, extension) = await ImageUpload.ReadAsync(content, length, cancellationToken);
        await using (image)
        {
            var key = await files.SaveAsync(image, extension, cancellationToken);
            var photo = business.AddPhoto(key);
            db.BusinessPhotos.Add(photo);
            await db.SaveChangesAsync(cancellationToken);
            return new PhotoResponse(photo.Id, ImageUpload.Url(key)!);
        }
    }

    public async Task DeletePhotoAsync(Guid userId, Guid photoId, CancellationToken cancellationToken)
    {
        var business = await FindEditableAsync(userId, cancellationToken);
        var photo = business.Photos.SingleOrDefault(p => p.Id == photoId)
            ?? throw new AppException(ErrorKind.NotFound, "Photo not found.");

        business.RemovePhoto(photo);
        db.BusinessPhotos.Remove(photo);
        await db.SaveChangesAsync(cancellationToken);
        await files.DeleteAsync(photo.FileKey, cancellationToken);
    }

    /// <summary>
    /// Starts delivering to a society, or changes its charges (null: the kitchen's own). Residents of
    /// that society who asked for it are marked fulfilled and returned, so they can be told.
    /// </summary>
    public async Task<DeliveryAreaChange> SetDeliveryAreaAsync(
        Guid userId, Guid societyId, DeliveryAreaRequest request, CancellationToken cancellationToken)
    {
        var business = await FindEditableAsync(userId, cancellationToken);
        if (!await db.Societies.AnyAsync(s => s.Id == societyId && s.IsActive, cancellationToken))
        {
            throw new AppException(ErrorKind.NotFound, "This society is not on KBK yet.");
        }

        var now = time.GetUtcNow().UtcDateTime;
        var isNew = !business.DeliversTo(societyId);
        var area = business.SetDeliveryArea(
            societyId,
            request.DeliveryCharge is { } charge ? Validate.Amount(charge, "Delivery charge", MaxAmount) : null,
            request.MinOrderValue is { } min ? Validate.Amount(min, "Minimum order", MaxAmount) : null,
            now);
        if (isNew)
        {
            db.DeliveryAreas.Add(area);
        }

        var asked = await db.DeliveryRequests
            .Where(r => r.BusinessId == business.Id && r.SocietyId == societyId && r.FulfilledAt == null)
            .ToListAsync(cancellationToken);
        foreach (var r in asked)
        {
            r.Fulfil(now);
        }

        await db.SaveChangesAsync(cancellationToken);

        var notify = isNew ? asked.Select(r => r.UserId).ToList() : [];
        if (notify.Count > 0)
        {
            var societyName = await db.Societies.Where(s => s.Id == societyId).Select(s => s.Name).SingleAsync(cancellationToken);
            foreach (var resident in notify)
            {
                notifications.Enqueue(new UserNotification(
                    resident,
                    $"{business.Name} now delivers to {societyName}",
                    "You asked, and they said yes. Order from their menu now.",
                    $"/kitchens/{business.Id}",
                    $"delivery-{business.Id}",
                    Event: null));
            }
        }

        return new DeliveryAreaChange(await ToResponseAsync(business, cancellationToken), notify);
    }

    public async Task<OwnerBusinessResponse> RemoveDeliveryAreaAsync(Guid userId, Guid societyId, CancellationToken cancellationToken)
    {
        var business = await FindEditableAsync(userId, cancellationToken);
        var area = business.DeliveryAreas.SingleOrDefault(a => a.SocietyId == societyId)
            ?? throw new AppException(ErrorKind.NotFound, "Your kitchen does not deliver to this society.");
        if (business.DeliveryAreas.Count == 1)
        {
            throw new AppException(ErrorKind.Validation, "Your kitchen needs at least one society to deliver to.");
        }

        business.RemoveDeliveryArea(societyId);
        db.DeliveryAreas.Remove(area);
        await db.SaveChangesAsync(cancellationToken);
        return await ToResponseAsync(business, cancellationToken);
    }

    /// <summary>Residents' open requests for delivery, counted per society (who asked stays private).</summary>
    public async Task<IReadOnlyList<DeliveryRequestSummary>> DeliveryRequestsAsync(Guid userId, CancellationToken cancellationToken)
    {
        var business = await FindMineAsync(userId, cancellationToken)
            ?? throw new AppException(ErrorKind.NotFound, "You have not registered a business yet.");
        var open = await db.DeliveryRequests
            .Where(r => r.BusinessId == business.Id && r.FulfilledAt == null)
            .Select(r => new { r.SocietyId, r.CreatedAt })
            .ToListAsync(cancellationToken);
        var names = await SocietyNamesAsync(open.Select(r => r.SocietyId), cancellationToken);
        return open
            .GroupBy(r => r.SocietyId)
            .Select(g => new DeliveryRequestSummary(g.Key, names.GetValueOrDefault(g.Key, ""), g.Count(), g.Max(r => r.CreatedAt)))
            .OrderByDescending(r => r.Count)
            .ThenBy(r => r.SocietyName)
            .ToList();
    }

    /// <summary>The owner's business, wherever customers are; kitchens are not filtered by society.</summary>
    internal Task<Business?> FindMineAsync(Guid userId, CancellationToken cancellationToken) =>
        db.Businesses
            .Include(b => b.Photos)
            .Include(b => b.DeliveryAreas)
            .SingleOrDefaultAsync(b => b.OwnerUserId == userId, cancellationToken);

    private async Task<Dictionary<Guid, string>> SocietyNamesAsync(IEnumerable<Guid> ids, CancellationToken cancellationToken)
    {
        var list = ids.Distinct().ToList();
        return await db.Societies.Where(s => list.Contains(s.Id)).ToDictionaryAsync(s => s.Id, s => s.Name, cancellationToken);
    }

    internal async Task<Business> FindEditableAsync(Guid userId, CancellationToken cancellationToken)
    {
        var business = await FindMineAsync(userId, cancellationToken)
            ?? throw new AppException(ErrorKind.NotFound, "You have not registered a business yet.");

        return business.Status == BusinessStatus.Deactivated
            ? throw new AppException(ErrorKind.Forbidden, "Your business has been deactivated. Please contact the TowerHaat team.")
            : business;
    }

    private async Task<Category> FindCategoryAsync(Guid typeId, Guid categoryId, CancellationToken cancellationToken) =>
        await db.Categories.SingleOrDefaultAsync(
            c => c.Id == categoryId && c.BusinessTypeId == typeId && c.IsActive, cancellationToken)
        ?? throw new AppException(ErrorKind.Validation, "Choose a category.");

    private static BusinessProfile ToProfile(SaveBusinessRequest request, string ownerPhone)
    {
        var whatsApp = ownerPhone;
        if (!string.IsNullOrWhiteSpace(request.WhatsAppPhone) && !PhoneNumber.TryNormalize(request.WhatsAppPhone, out whatsApp))
        {
            throw new AppException(ErrorKind.Validation, "Enter a valid 10-digit WhatsApp number.");
        }

        return new BusinessProfile(
            Validate.Required(request.Name, "Business name", MaxNameLength),
            Validate.Optional(request.Description, "Description", MaxDescriptionLength),
            Validate.UpiId(request.UpiId),
            Validate.FssaiNumber(request.FssaiNumber),
            whatsApp);
    }

    private static TimeOnly ParseTime(string? value, string field) =>
        TimeOnly.TryParseExact(value?.Trim(), ["HH:mm", "HH:mm:ss"], CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsed)
            ? parsed
            : throw new AppException(ErrorKind.Validation, $"{field} is not a valid time.");

    private async Task<OwnerBusinessResponse> ToResponseAsync(Business business, CancellationToken cancellationToken)
    {
        var type = await db.BusinessTypes.SingleAsync(t => t.Id == business.BusinessTypeId, cancellationToken);
        var category = await db.Categories.SingleAsync(c => c.Id == business.CategoryId, cancellationToken);
        var names = await SocietyNamesAsync(business.DeliveryAreas.Select(a => a.SocietyId), cancellationToken);

        return new OwnerBusinessResponse(
            business.Id,
            business.Name,
            business.Description,
            type.Id,
            type.Name,
            type.OrderingEnabled,
            category.Id,
            category.Name,
            business.UpiId,
            business.FssaiNumber,
            business.WhatsAppPhone,
            business.Status,
            business.StatusNote,
            Settings(business),
            business.IsOpenAt(IndiaTime.TimeNow(time)),
            business.Photos.OrderBy(p => p.SortOrder).Select(p => new PhotoResponse(p.Id, ImageUpload.Url(p.FileKey)!)).ToList(),
            business.HomeSocietyId,
            business.DeliveryAreas
                .Select(a => new DeliveryAreaResponse(
                    a.SocietyId,
                    names.GetValueOrDefault(a.SocietyId, ""),
                    a.SocietyId == business.HomeSocietyId,
                    a.DeliveryCharge,
                    a.MinOrderValue))
                .OrderByDescending(a => a.IsHome)
                .ThenBy(a => a.SocietyName, StringComparer.OrdinalIgnoreCase)
                .ToList());
    }

    internal static BusinessSettingsResponse Settings(Business business) => new(
        Format(business.Hours.OpensAt),
        Format(business.Hours.ClosesAt),
        business.Hours.AcceptOrdersUntil is { } until ? Format(until) : null,
        business.IsOpen,
        business.MinOrderValue,
        business.DeliveryCharge);

    private static string Format(TimeOnly time) => time.ToString("HH:mm", CultureInfo.InvariantCulture);
}
