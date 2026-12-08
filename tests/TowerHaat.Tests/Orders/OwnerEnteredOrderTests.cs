using TowerHaat.Application.Businesses;
using TowerHaat.Application.Common;
using TowerHaat.Application.Orders;
using TowerHaat.Domain.Orders;
using TowerHaat.Domain.Societies;
using TowerHaat.Tests.Support;

namespace TowerHaat.Tests.Orders;

/// <summary>Owners enter orders taken on WhatsApp or by phone, so every order is in one place.</summary>
public sealed class OwnerEnteredOrderTests : IDisposable
{
    private readonly BusinessHarness _h = new();

    private static EnterOrderRequest Request(Kitchen k, Guid society, OrderSource source = OrderSource.WhatsApp, decimal? charge = null, Guid? key = null) =>
        new("Meera", "98765 00111", society, "K", "1002", [new(k.Thali, 2)], "Less oil", PaymentMethod.Upi, source, charge, key ?? Guid.NewGuid());

    [Fact]
    public async Task Order_from_WhatsApp_starts_accepted_with_the_societys_charge_and_no_customer_account()
    {
        var k = await Kitchen.OpenAsync(_h);
        await _h.As(Society.AceDivinoId).Owner.SetDeliveryAreaAsync(k.OwnerId, _h.OtherSociety.Id, new DeliveryAreaRequest(40, null), _h.Ct);
        _h.Notifications.Clear();

        var order = await k.Owner.EnterAsync(k.OwnerId, Request(k, _h.OtherSociety.Id), _h.Ct);

        Assert.Equal((OrderStatus.Accepted, OrderSource.WhatsApp, 1), (order.Status, order.Source, order.OrderNo));
        Assert.Equal((240m, 40m, 280m), (order.Subtotal, order.DeliveryCharge, order.Total));
        Assert.Equal(("Meera", "+919876500111", "Other Society", "K", "1002"), (order.CustomerName, order.CustomerPhone, order.SocietyName, order.Tower, order.Flat));
        Assert.Equal([OrderStatus.Placed, OrderStatus.Accepted], order.History.Select(h => h.Status));
        Assert.Empty(_h.Notifications.Items);

        // It is in the owner's list and prep summary like any other order.
        var list = await k.Owner.ListAsync(k.OwnerId, OwnerOrderTab.Preparing, _h.Ct);
        Assert.Equal(OrderSource.WhatsApp, Assert.Single(list.Orders).Source);
    }

    [Fact]
    public async Task Entering_the_same_order_twice_keeps_one_and_numbers_follow_app_orders()
    {
        var k = await Kitchen.OpenAsync(_h);
        var customer = await _h.ResidentAsync();
        await k.OrderAsync(customer, (k.Thali, 1));
        var key = Guid.NewGuid();

        var first = await k.Owner.EnterAsync(k.OwnerId, Request(k, Society.AceDivinoId, OrderSource.Phone, charge: 0, key: key), _h.Ct);
        var again = await k.Owner.EnterAsync(k.OwnerId, Request(k, Society.AceDivinoId, OrderSource.Phone, charge: 0, key: key), _h.Ct);

        Assert.Equal(first.Id, again.Id);
        Assert.Equal((2, 0m), (first.OrderNo, first.DeliveryCharge));
    }

    [Fact]
    public async Task Moves_and_payments_work_without_notifying_anyone()
    {
        var k = await Kitchen.OpenAsync(_h);
        var order = await k.Owner.EnterAsync(k.OwnerId, Request(k, Society.AceDivinoId), _h.Ct);
        _h.Notifications.Clear();

        await k.Owner.AdvanceAsync(k.OwnerId, order.Id, _h.Ct);
        var paid = await k.Owner.UpdatePaymentAsync(k.OwnerId, order.Id, new(Application.Payments.PaymentAction.Confirm, null), _h.Ct);

        Assert.Equal((OrderStatus.Preparing, PaymentStatus.Confirmed), (paid.Status, paid.Payment.Status));
        Assert.Empty(_h.Notifications.Items);
    }

    [Fact]
    public async Task App_source_other_kitchens_dishes_and_bad_phones_are_refused()
    {
        var k = await Kitchen.OpenAsync(_h);
        var other = await Kitchen.OpenAsync(_h, "Other Kitchen");

        await Assert.ThrowsAsync<AppException>(() => k.Owner.EnterAsync(k.OwnerId, Request(k, Society.AceDivinoId, OrderSource.App), _h.Ct));
        await Assert.ThrowsAsync<AppException>(() => k.Owner.EnterAsync(k.OwnerId, Request(other, Society.AceDivinoId), _h.Ct));
        await Assert.ThrowsAsync<AppException>(() => k.Owner.EnterAsync(
            k.OwnerId, Request(k, Society.AceDivinoId) with { CustomerPhone = "12" }, _h.Ct));
        var noPhone = await k.Owner.EnterAsync(k.OwnerId, Request(k, Society.AceDivinoId) with { CustomerPhone = null }, _h.Ct);
        Assert.Equal(string.Empty, noPhone.CustomerPhone);
    }

    public void Dispose() => _h.Dispose();
}
