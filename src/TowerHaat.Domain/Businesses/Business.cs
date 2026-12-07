using TowerHaat.Domain.Common;

namespace TowerHaat.Domain.Businesses;

/// <summary>
/// A home kitchen or business run by a resident (B-01). It is Pending until a platform admin
/// approves it (A-02). It lives in its owner's society and delivers to the societies in its
/// delivery areas, starting with its own; customers in those societies can order from it.
/// Kitchens are platform data, not filtered by society: anyone can browse an active one.
/// </summary>
public class Business : Entity
{
    public const int MaxPhotos = 6;

    private readonly List<BusinessPhoto> _photos = [];
    private readonly List<DeliveryArea> _deliveryAreas = [];

    private Business()
    {
    }

    public Business(
        Guid ownerUserId,
        Guid homeSocietyId,
        BusinessType type,
        Category category,
        BusinessProfile profile,
        DateTime createdAt)
    {
        if (category.BusinessTypeId != type.Id)
        {
            throw new InvalidOperationException("The category belongs to another business type.");
        }

        OwnerUserId = ownerUserId;
        HomeSocietyId = homeSocietyId;
        BusinessTypeId = type.Id;
        CategoryId = category.Id;
        Status = BusinessStatus.Pending;
        CreatedAt = createdAt;
        ApplyProfile(profile);
        _deliveryAreas.Add(new DeliveryArea(this, homeSocietyId, null, null, createdAt));
    }

    /// <summary>The owner's society, where the kitchen is.</summary>
    public Guid HomeSocietyId { get; private set; }

    public Guid OwnerUserId { get; private set; }

    public Guid BusinessTypeId { get; private set; }

    public Guid CategoryId { get; private set; }

    public string Name { get; private set; } = null!;

    public string? Description { get; private set; }

    public string? UpiId { get; private set; }

    public string? FssaiNumber { get; private set; }

    /// <summary>Number customers reach on WhatsApp (C-03); defaults to the owner's phone.</summary>
    public string WhatsAppPhone { get; private set; } = null!;

    public BusinessStatus Status { get; private set; }

    /// <summary>The admin's note on the last approval decision, shown to the owner.</summary>
    public string? StatusNote { get; private set; }

    public DateTime CreatedAt { get; private set; }

    public DateTime? ApprovedAt { get; private set; }

    public BusinessHours Hours { get; private set; } = BusinessHours.Default;

    /// <summary>The owner's open/closed switch (B-02). Closed overrides the hours.</summary>
    public bool IsOpen { get; private set; } = true;

    public decimal MinOrderValue { get; private set; }

    public decimal DeliveryCharge { get; private set; }

    public IReadOnlyCollection<BusinessPhoto> Photos => _photos;

    /// <summary>The societies the kitchen delivers to, each with its own charges if set.</summary>
    public IReadOnlyCollection<DeliveryArea> DeliveryAreas => _deliveryAreas;

    public bool DeliversTo(Guid societyId) => _deliveryAreas.Any(a => a.SocietyId == societyId);

    /// <summary>Delivery charge and minimum order for a society: its own if set, else the kitchen's.</summary>
    public (decimal DeliveryCharge, decimal MinOrderValue) ChargesFor(Guid societyId)
    {
        var area = _deliveryAreas.SingleOrDefault(a => a.SocietyId == societyId);
        return (area?.DeliveryCharge ?? DeliveryCharge, area?.MinOrderValue ?? MinOrderValue);
    }

    /// <summary>Starts delivering to a society, or changes its charges. Null charges use the kitchen's.</summary>
    public DeliveryArea SetDeliveryArea(Guid societyId, decimal? deliveryCharge, decimal? minOrderValue, DateTime now)
    {
        if (deliveryCharge < 0 || minOrderValue < 0)
        {
            throw new ArgumentOutOfRangeException(nameof(deliveryCharge), "Amounts cannot be negative.");
        }

        var area = _deliveryAreas.SingleOrDefault(a => a.SocietyId == societyId);
        if (area is null)
        {
            area = new DeliveryArea(this, societyId, deliveryCharge, minOrderValue, now);
            _deliveryAreas.Add(area);
        }
        else
        {
            area.SetCharges(deliveryCharge, minOrderValue);
        }
        return area;
    }

    /// <summary>Stops delivering to a society. A kitchen always delivers somewhere.</summary>
    public void RemoveDeliveryArea(Guid societyId)
    {
        var area = _deliveryAreas.SingleOrDefault(a => a.SocietyId == societyId)
            ?? throw new InvalidOperationException("The kitchen does not deliver to this society.");
        if (_deliveryAreas.Count == 1)
        {
            throw new InvalidOperationException("A kitchen needs at least one society to deliver to.");
        }
        _deliveryAreas.Remove(area);
    }

    /// <summary>Edits the profile. A rejected business goes back to Pending for another review.</summary>
    public void UpdateProfile(Category category, BusinessProfile profile)
    {
        if (category.BusinessTypeId != BusinessTypeId)
        {
            throw new InvalidOperationException("The category belongs to another business type.");
        }

        CategoryId = category.Id;
        ApplyProfile(profile);

        if (Status == BusinessStatus.Rejected)
        {
            Status = BusinessStatus.Pending;
        }
    }

    public void UpdateSettings(BusinessHours hours, decimal minOrderValue, decimal deliveryCharge)
    {
        if (minOrderValue < 0 || deliveryCharge < 0)
        {
            throw new ArgumentOutOfRangeException(nameof(minOrderValue), "Amounts cannot be negative.");
        }

        Hours = hours;
        MinOrderValue = minOrderValue;
        DeliveryCharge = deliveryCharge;
    }

    public void SetOpen(bool isOpen) => IsOpen = isOpen;

    public void Approve(string? note, DateTime now)
    {
        RequireStatus(BusinessStatus.Pending, BusinessStatus.Rejected, BusinessStatus.Deactivated);
        Status = BusinessStatus.Active;
        StatusNote = note;
        ApprovedAt ??= now;
    }

    public void Reject(string note)
    {
        RequireStatus(BusinessStatus.Pending);
        Status = BusinessStatus.Rejected;
        StatusNote = note;
    }

    public void Deactivate(string note)
    {
        RequireStatus(BusinessStatus.Active, BusinessStatus.Pending);
        Status = BusinessStatus.Deactivated;
        StatusNote = note;
    }

    /// <summary>Open for customers right now: active, switched on and within today's hours (C-02).</summary>
    public bool IsOpenAt(TimeOnly localTime) => Status == BusinessStatus.Active && IsOpen && Hours.Contains(localTime);

    public BusinessPhoto AddPhoto(string fileKey)
    {
        if (_photos.Count >= MaxPhotos)
        {
            throw new InvalidOperationException($"A business can have at most {MaxPhotos} photos.");
        }

        var photo = new BusinessPhoto(this, fileKey, _photos.Count == 0 ? 0 : _photos.Max(p => p.SortOrder) + 1);
        _photos.Add(photo);
        return photo;
    }

    public void RemovePhoto(BusinessPhoto photo) => _photos.Remove(photo);

    private void ApplyProfile(BusinessProfile profile)
    {
        Name = profile.Name;
        Description = profile.Description;
        UpiId = profile.UpiId;
        FssaiNumber = profile.FssaiNumber;
        WhatsAppPhone = profile.WhatsAppPhone;
    }

    private void RequireStatus(params BusinessStatus[] allowed)
    {
        if (!allowed.Contains(Status))
        {
            throw new InvalidOperationException($"A {Status} business cannot change this way.");
        }
    }
}

public sealed record BusinessProfile(
    string Name,
    string? Description,
    string? UpiId,
    string? FssaiNumber,
    string WhatsAppPhone);
