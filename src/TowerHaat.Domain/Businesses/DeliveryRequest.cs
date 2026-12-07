using TowerHaat.Domain.Common;

namespace TowerHaat.Domain.Businesses;

/// <summary>
/// A resident asking a kitchen to deliver to their society. One per resident and kitchen; it is
/// fulfilled when the kitchen starts delivering there, and the resident is told.
/// </summary>
public class DeliveryRequest : Entity
{
    private DeliveryRequest()
    {
    }

    public DeliveryRequest(Guid businessId, Guid societyId, Guid userId, DateTime createdAt)
    {
        BusinessId = businessId;
        SocietyId = societyId;
        UserId = userId;
        CreatedAt = createdAt;
    }

    public Guid BusinessId { get; private set; }

    public Guid SocietyId { get; private set; }

    public Guid UserId { get; private set; }

    public DateTime CreatedAt { get; private set; }

    public DateTime? FulfilledAt { get; private set; }

    public void Fulfil(DateTime now) => FulfilledAt ??= now;
}
