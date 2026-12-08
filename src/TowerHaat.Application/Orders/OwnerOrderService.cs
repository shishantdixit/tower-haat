using Microsoft.EntityFrameworkCore;
using TowerHaat.Application.Abstractions;
using TowerHaat.Application.Common;
using TowerHaat.Application.Notifications;
using TowerHaat.Application.Payments;
using TowerHaat.Domain.Businesses;
using TowerHaat.Domain.Orders;

namespace TowerHaat.Application.Orders;

/// <summary>
/// The business's side of ordering: dashboard (B-05), status actions (B-06) and prep summary (B-07).
/// An owner only ever sees orders placed with their own business, so the customer's phone and flat
/// stay private to the business serving that order.
/// </summary>
public sealed class OwnerOrderService(IAppDbContext db, OrderViews views, OrderNotifications notifications, TimeProvider time)
{
    public const int MaxReasonLength = 300;

    public async Task<OwnerOrdersResponse> ListAsync(Guid userId, OwnerOrderTab tab, CancellationToken cancellationToken)
    {
        var business = await MyBusinessAsync(userId, cancellationToken);
        await views.ExpireDueAsync(cancellationToken);

        var doneSince = IndiaTime.StartOfTodayUtc(time).AddDays(-1);
        var mine = db.Orders.Where(o => o.BusinessId == business.Id);
        var open = await mine
            .Where(o => OrderStatuses.Open.Contains(o.Status))
            .Select(o => o.Status)
            .ToListAsync(cancellationToken);
        var done = await mine.CountAsync(o => !OrderStatuses.Open.Contains(o.Status) && o.StatusChangedAt >= doneSince, cancellationToken);

        var counts = new Dictionary<OwnerOrderTab, int>
        {
            [OwnerOrderTab.New] = open.Count(s => s == OrderStatus.Placed),
            [OwnerOrderTab.Preparing] = open.Count(s => s is OrderStatus.Accepted or OrderStatus.Preparing),
            [OwnerOrderTab.OutForDelivery] = open.Count(s => s == OrderStatus.OutForDelivery),
            [OwnerOrderTab.Done] = done,
        };

        var query = mine.Include(o => o.Items)
            .Include(o => o.Payment).AsQueryable();
        query = tab switch
        {
            OwnerOrderTab.New => query.Where(o => o.Status == OrderStatus.Placed),
            OwnerOrderTab.Preparing => query.Where(o => o.Status == OrderStatus.Accepted || o.Status == OrderStatus.Preparing),
            OwnerOrderTab.OutForDelivery => query.Where(o => o.Status == OrderStatus.OutForDelivery),
            _ => query.Where(o => !OrderStatuses.Open.Contains(o.Status) && o.StatusChangedAt >= doneSince),
        };

        // Open orders oldest first, so nothing waits; finished ones newest first.
        var orders = tab == OwnerOrderTab.Done
            ? await query.OrderByDescending(o => o.StatusChangedAt).Take(100).ToListAsync(cancellationToken)
            : await query.OrderBy(o => o.PlacedAt).ToListAsync(cancellationToken);

        return new OwnerOrdersResponse(counts, await views.ToSummariesAsync(orders, cancellationToken));
    }

    public async Task<OrderResponse> GetAsync(Guid userId, Guid orderId, CancellationToken cancellationToken)
    {
        await views.ExpireDueAsync(cancellationToken);
        return await views.ToResponseAsync(await FindAsync(userId, orderId, cancellationToken), cancellationToken);
    }

    public Task<OrderResponse> AcceptAsync(Guid userId, Guid orderId, CancellationToken cancellationToken) =>
        ChangeAsync(userId, orderId, (o, now) => o.Accept(userId, now), notifications.StatusChangedAsync, cancellationToken);

    public Task<OrderResponse> RejectAsync(Guid userId, Guid orderId, ReasonRequest request, CancellationToken cancellationToken) =>
        ChangeAsync(userId, orderId, (o, now) => o.Reject(userId, Reason(request), now), notifications.StatusChangedAsync, cancellationToken);

    public Task<OrderResponse> AdvanceAsync(Guid userId, Guid orderId, CancellationToken cancellationToken) =>
        ChangeAsync(userId, orderId, (o, now) => o.Advance(userId, now), notifications.StatusChangedAsync, cancellationToken);

    public Task<OrderResponse> CancelAsync(Guid userId, Guid orderId, ReasonRequest request, CancellationToken cancellationToken) =>
        ChangeAsync(userId, orderId, (o, now) => o.CancelByOwner(userId, Reason(request), now), notifications.StatusChangedAsync, cancellationToken);

    /// <summary>B-08: UPI received, cash collected, disputed or refunded.</summary>
    public Task<OrderResponse> UpdatePaymentAsync(Guid userId, Guid orderId, PaymentActionRequest request, CancellationToken cancellationToken)
    {
        var note = Validate.Optional(request.Note, "Note", MaxReasonLength);
        return ChangeAsync(userId, orderId, (o, now) =>
        {
            switch (request.Action)
            {
                case PaymentAction.Confirm:
                    o.ConfirmUpiReceived(now);
                    break;
                case PaymentAction.Collect:
                    o.MarkCashCollected(now);
                    break;
                case PaymentAction.Dispute:
                    o.DisputePayment(note, now);
                    break;
                case PaymentAction.Refund:
                    o.MarkRefunded(now);
                    break;
                default:
                    throw new AppException(ErrorKind.Validation, "Unknown payment action.");
            }
        }, notifications.PaymentChangedAsync, cancellationToken);
    }

    /// <summary>
    /// Item-wise totals for today's open orders (B-07): what is accepted and still to be made, and
    /// what is waiting to be accepted. Orders for tomorrow are left out.
    /// </summary>
    public async Task<PrepSummaryResponse> PrepSummaryAsync(Guid userId, CancellationToken cancellationToken)
    {
        var business = await MyBusinessAsync(userId, cancellationToken);
        await views.ExpireDueAsync(cancellationToken);

        var endOfToday = IndiaTime.StartOfTodayUtc(time).AddDays(1);
        var orders = await db.Orders
            .Include(o => o.Items)
            .Include(o => o.Payment)
            .Where(o => o.BusinessId == business.Id
                && (o.Status == OrderStatus.Placed || o.Status == OrderStatus.Accepted || o.Status == OrderStatus.Preparing)
                && (o.PreferredTime == null || o.PreferredTime < endOfToday))
            .ToListAsync(cancellationToken);

        var lines = orders
            .SelectMany(o => o.Items.Select(i => (o.Status, Item: i)))
            .GroupBy(x => x.Item.NameSnapshot)
            .Select(g => new PrepLine(
                g.Key,
                g.First().Item.IsVegSnapshot,
                g.Where(x => x.Status != OrderStatus.Placed).Sum(x => x.Item.Quantity),
                g.Where(x => x.Status == OrderStatus.Placed).Sum(x => x.Item.Quantity)))
            .OrderByDescending(l => l.ToPrepare)
            .ThenBy(l => l.Name)
            .ToList();

        return new PrepSummaryResponse(
            orders.Count(o => o.Status != OrderStatus.Placed),
            orders.Count(o => o.Status == OrderStatus.Placed),
            lines);
    }

    private async Task<OrderResponse> ChangeAsync(
        Guid userId,
        Guid orderId,
        Action<Order, DateTime> change,
        Func<Order, CancellationToken, Task> notify,
        CancellationToken cancellationToken)
    {
        await views.ExpireDueAsync(cancellationToken);
        var order = await FindAsync(userId, orderId, cancellationToken);

        try
        {
            change(order, time.GetUtcNow().UtcDateTime);
        }
        catch (InvalidOperationException e)
        {
            throw new AppException(ErrorKind.Conflict, e.Message);
        }

        await db.SaveChangesAsync(cancellationToken);
        await notify(order, cancellationToken);
        return await views.ToResponseAsync(order, cancellationToken);
    }

    /// <summary>
    /// An order the owner took on WhatsApp, a call or in person, entered so every order is in one place:
    /// the same prep list, payments and history. It starts accepted; the owner decides what they can
    /// make, so hours and daily limits are not checked. Delivery charge: the given one, else the
    /// customer's society's (or the kitchen's own).
    /// </summary>
    public async Task<OrderResponse> EnterAsync(Guid userId, EnterOrderRequest request, CancellationToken cancellationToken)
    {
        var business = await db.Businesses
            .Include(b => b.DeliveryAreas)
            .SingleOrDefaultAsync(b => b.OwnerUserId == userId, cancellationToken)
            ?? throw new AppException(ErrorKind.NotFound, "You have not registered a business yet.");
        if (business.Status != BusinessStatus.Active)
        {
            throw new AppException(ErrorKind.Validation, "Your kitchen takes orders once it is approved.");
        }

        var existing = await db.Orders
            .Include(o => o.Items).Include(o => o.Payment).Include(o => o.History)
            .SingleOrDefaultAsync(o => o.BusinessId == business.Id && o.IdempotencyKey == request.IdempotencyKey, cancellationToken);
        if (existing is not null)
        {
            return await views.ToResponseAsync(existing, cancellationToken);
        }

        if (request.Source == OrderSource.App)
        {
            throw new AppException(ErrorKind.Validation, "Choose where the order came from: WhatsApp, a call or other.");
        }
        var society = await db.Societies.SingleOrDefaultAsync(s => s.Id == request.SocietyId && s.IsActive, cancellationToken)
            ?? throw new AppException(ErrorKind.Validation, "Choose the customer's society.");
        var name = Validate.Required(request.CustomerName, "Customer name", 80);
        var phone = string.Empty;
        if (!string.IsNullOrWhiteSpace(request.CustomerPhone) && !Domain.Users.PhoneNumber.TryNormalize(request.CustomerPhone, out phone))
        {
            throw new AppException(ErrorKind.Validation, "Enter a valid 10-digit mobile number, or leave it empty.");
        }
        var tower = Validate.Required(request.Tower, "Tower", 50);
        var flat = Validate.Required(request.Flat, "Flat", 20);

        var quantities = (request.Items ?? [])
            .GroupBy(l => l.ItemId)
            .Select(g => (ItemId: g.Key, Quantity: g.Sum(l => l.Quantity)))
            .ToList();
        if (quantities.Count == 0 || quantities.Any(q => q.Quantity is < 1 or > OrderItem.MaxQuantity))
        {
            throw new AppException(ErrorKind.Validation, $"Add dishes, 1 to {OrderItem.MaxQuantity} of each.");
        }
        var ids = quantities.Select(q => q.ItemId).ToList();
        var items = await db.CatalogItems
            .Where(i => i.BusinessId == business.Id && ids.Contains(i.Id))
            .ToDictionaryAsync(i => i.Id, cancellationToken);
        if (items.Count != ids.Count)
        {
            throw new AppException(ErrorKind.Validation, "A dish is no longer on your menu.");
        }

        var charge = request.DeliveryCharge is { } given
            ? Validate.Amount(given, "Delivery charge", 10_000)
            : business.ChargesFor(society.Id).DeliveryCharge;
        var customer = new OrderCustomer(name, phone, society.Id, society.Name, tower, flat);
        var lines = quantities.Select(q => (items[q.ItemId], q.Quantity)).ToList();
        var note = Validate.Optional(request.Note, "Note", OrderService.MaxNoteLength);
        var now = time.GetUtcNow().UtcDateTime;

        for (var attempt = 1; ; attempt++)
        {
            var orderNo = (await db.Orders.Where(o => o.BusinessId == business.Id).MaxAsync(o => (int?)o.OrderNo, cancellationToken) ?? 0) + 1;
            var order = Order.TakenByOwner(
                business, orderNo, customer, lines, charge, null, note, request.PaymentMethod, request.IdempotencyKey, request.Source, now);
            db.Orders.Add(order);
            try
            {
                await db.SaveChangesAsync(cancellationToken);
                return await views.ToResponseAsync(order, cancellationToken);
            }
            catch (DbUpdateException) when (attempt < 3)
            {
                db.DiscardPendingChanges();
            }
        }
    }

    private async Task<Business> MyBusinessAsync(Guid userId, CancellationToken cancellationToken) =>
        await db.Businesses.SingleOrDefaultAsync(b => b.OwnerUserId == userId, cancellationToken)
        ?? throw new AppException(ErrorKind.NotFound, "You have not registered a business yet.");

    /// <summary>Only orders placed with the owner's own business.</summary>
    private async Task<Order> FindAsync(Guid userId, Guid orderId, CancellationToken cancellationToken)
    {
        var business = await MyBusinessAsync(userId, cancellationToken);
        return await db.Orders
            .Include(o => o.Items)
            .Include(o => o.Payment)
            .Include(o => o.History)
            .SingleOrDefaultAsync(o => o.Id == orderId && o.BusinessId == business.Id, cancellationToken)
            ?? throw new AppException(ErrorKind.NotFound, "Order not found.");
    }

    private static string Reason(ReasonRequest request)
    {
        var reason = request.Reason?.Trim();
        if (string.IsNullOrEmpty(reason))
        {
            throw new AppException(ErrorKind.Validation, "Tell the customer why.");
        }

        return reason.Length <= MaxReasonLength
            ? reason
            : throw new AppException(ErrorKind.Validation, $"The reason can be at most {MaxReasonLength} characters.");
    }
}
