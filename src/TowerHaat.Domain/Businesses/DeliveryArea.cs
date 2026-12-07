using TowerHaat.Domain.Common;

namespace TowerHaat.Domain.Businesses;

/// <summary>A society a kitchen delivers to. Its charges, when set, replace the kitchen's own there.</summary>
public class DeliveryArea : Entity
{
    private DeliveryArea()
    {
    }

    internal DeliveryArea(Business business, Guid societyId, decimal? deliveryCharge, decimal? minOrderValue, DateTime addedAt)
    {
        BusinessId = business.Id;
        SocietyId = societyId;
        DeliveryCharge = deliveryCharge;
        MinOrderValue = minOrderValue;
        AddedAt = addedAt;
    }

    public Guid BusinessId { get; private set; }

    public Guid SocietyId { get; private set; }

    /// <summary>Null: the kitchen's own delivery charge.</summary>
    public decimal? DeliveryCharge { get; private set; }

    /// <summary>Null: the kitchen's own minimum order.</summary>
    public decimal? MinOrderValue { get; private set; }

    public DateTime AddedAt { get; private set; }

    internal void SetCharges(decimal? deliveryCharge, decimal? minOrderValue)
    {
        DeliveryCharge = deliveryCharge;
        MinOrderValue = minOrderValue;
    }
}
