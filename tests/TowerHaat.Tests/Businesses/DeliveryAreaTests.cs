using TowerHaat.Application.Businesses;
using TowerHaat.Application.Common;
using TowerHaat.Domain.Societies;
using TowerHaat.Tests.Support;

namespace TowerHaat.Tests.Businesses;

/// <summary>Kitchens choose the societies they deliver to; residents elsewhere can ask for theirs.</summary>
public sealed class DeliveryAreaTests : IDisposable
{
    private readonly BusinessHarness _h = new();

    [Fact]
    public async Task A_new_kitchen_delivers_to_its_own_society()
    {
        var (owner, _) = await _h.BusinessAsync();

        var kitchen = (await _h.As(Society.AceDivinoId).Owner.GetMineAsync(owner, _h.Ct))!;

        var home = Assert.Single(kitchen.DeliveryAreas);
        Assert.Equal((Society.AceDivinoId, "Ace Divino", true, (decimal?)null), (home.SocietyId, home.SocietyName, home.IsHome, home.DeliveryCharge));
    }

    [Fact]
    public async Task Owner_adds_a_society_with_its_own_charges_and_can_remove_it_but_not_the_last()
    {
        var (owner, _) = await _h.BusinessAsync();
        var service = _h.As(Society.AceDivinoId).Owner;

        var added = await service.SetDeliveryAreaAsync(owner, _h.OtherSociety.Id, new DeliveryAreaRequest(30, 150), _h.Ct);
        var other = added.Business.DeliveryAreas.Single(a => a.SocietyId == _h.OtherSociety.Id);
        Assert.Equal(("Other Society", false, 30m, 150m), (other.SocietyName, other.IsHome, other.DeliveryCharge, other.MinOrderValue));

        var changed = await service.SetDeliveryAreaAsync(owner, _h.OtherSociety.Id, new DeliveryAreaRequest(null, null), _h.Ct);
        Assert.Null(changed.Business.DeliveryAreas.Single(a => a.SocietyId == _h.OtherSociety.Id).DeliveryCharge);
        Assert.Equal(2, changed.Business.DeliveryAreas.Count);

        var removed = await service.RemoveDeliveryAreaAsync(owner, Society.AceDivinoId, _h.Ct);
        Assert.Equal([_h.OtherSociety.Id], removed.DeliveryAreas.Select(a => a.SocietyId));
        var last = await Assert.ThrowsAsync<AppException>(
            () => service.RemoveDeliveryAreaAsync(owner, _h.OtherSociety.Id, _h.Ct));
        Assert.Contains("at least one society", last.Message);
    }

    [Fact]
    public async Task Unknown_society_or_negative_charges_are_refused()
    {
        var (owner, _) = await _h.BusinessAsync();
        var service = _h.As(Society.AceDivinoId).Owner;

        await Assert.ThrowsAsync<AppException>(
            () => service.SetDeliveryAreaAsync(owner, Guid.CreateVersion7(), new DeliveryAreaRequest(null, null), _h.Ct));
        await Assert.ThrowsAsync<AppException>(
            () => service.SetDeliveryAreaAsync(owner, _h.OtherSociety.Id, new DeliveryAreaRequest(-5, null), _h.Ct));
    }

    [Fact]
    public async Task Residents_ask_for_delivery_the_owner_sees_counts_and_adding_the_society_fulfils_them()
    {
        var (owner, kitchen) = await _h.BusinessAsync();
        var asha = await _h.ResidentAsync(_h.OtherSociety.Id);
        var ravi = await _h.ResidentAsync(_h.OtherSociety.Id);
        var directory = _h.As(_h.OtherSociety.Id).Directory;

        await directory.RequestDeliveryAsync(asha, kitchen, _h.Ct);
        await directory.RequestDeliveryAsync(asha, kitchen, _h.Ct); // asking twice counts once
        await directory.RequestDeliveryAsync(ravi, kitchen, _h.Ct);

        var card = (await directory.ListAsync(asha, _h.Ct)).Businesses.Single();
        Assert.Equal((false, true), (card.DeliversToYou, card.HasRequestedDelivery));

        var requests = await _h.As(Society.AceDivinoId).Owner.DeliveryRequestsAsync(owner, _h.Ct);
        Assert.Equal([("Other Society", 2)], requests.Select(r => (r.SocietyName, r.Count)));

        var change = await _h.As(Society.AceDivinoId).Owner.SetDeliveryAreaAsync(
            owner, _h.OtherSociety.Id, new DeliveryAreaRequest(null, null), _h.Ct);

        Assert.Equal(new[] { asha, ravi }.Order(), change.NotifyUserIds.Order());
        var notices = _h.Notifications.Items.Where(n => n.Url == $"/kitchens/{kitchen}").ToList();
        Assert.Equal(new[] { asha, ravi }.Order(), notices.Select(n => n.UserId).Order());
        Assert.Equal("Asha's Kitchen now delivers to Other Society", notices[0].Title);
        Assert.Empty(await _h.As(Society.AceDivinoId).Owner.DeliveryRequestsAsync(owner, _h.Ct));
        card = (await directory.ListAsync(asha, _h.Ct)).Businesses.Single();
        Assert.Equal((true, false), (card.DeliversToYou, card.HasRequestedDelivery));
    }

    [Fact]
    public async Task Asking_a_kitchen_that_already_delivers_or_your_own_is_refused()
    {
        var (owner, kitchen) = await _h.BusinessAsync();
        var neighbour = await _h.ResidentAsync();
        var directory = _h.As(Society.AceDivinoId).Directory;

        var already = await Assert.ThrowsAsync<AppException>(() => directory.RequestDeliveryAsync(neighbour, kitchen, _h.Ct));
        var own = await Assert.ThrowsAsync<AppException>(() => directory.RequestDeliveryAsync(owner, kitchen, _h.Ct));

        Assert.Equal(ErrorKind.Conflict, already.Kind);
        Assert.Equal(ErrorKind.Validation, own.Kind);
    }

    public void Dispose() => _h.Dispose();
}
