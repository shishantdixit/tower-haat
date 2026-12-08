namespace TowerHaat.Application.Directory;

public sealed record DirectoryResponse(IReadOnlyList<CategoryChip> Categories, IReadOnlyList<BusinessCard> Businesses);

public sealed record CategoryChip(Guid Id, string Name, int Count);

/// <summary>
/// A business on the home screen. <see cref="IsPureVeg"/> is true when every visible item is marked veg;
/// <see cref="Dishes"/> names the visible items, so the home screen can show and search them.
/// <see cref="DeliversToYou"/> says whether the customer's society is one of its delivery areas;
/// the charges are that society's, and <see cref="IsAcceptingOrders"/> is false where it does not deliver.
/// </summary>
public sealed record BusinessCard(
    Guid Id,
    string Name,
    string? Description,
    string BusinessTypeName,
    Guid CategoryId,
    string CategoryName,
    bool OrderingEnabled,
    bool IsOpenNow,
    string OpensAt,
    string ClosesAt,
    string? CoverPhotoUrl,
    bool IsAcceptingOrders,
    decimal MinOrderValue,
    decimal DeliveryCharge,
    bool IsPureVeg,
    IReadOnlyList<string> Dishes,
    bool DeliversToYou,
    bool HasRequestedDelivery,
    string HomeSocietyName,
    int DeliverySocietyCount);

public sealed record BusinessPage(
    Guid Id,
    string Name,
    string? Description,
    string BusinessTypeName,
    string CategoryName,
    bool OrderingEnabled,
    bool IsOpenNow,
    bool IsAcceptingOrders,
    string OpensAt,
    string ClosesAt,
    string? AcceptOrdersUntil,
    decimal MinOrderValue,
    decimal DeliveryCharge,
    string? FssaiNumber,
    bool AcceptsUpi,
    string WhatsAppUrl,
    bool IsOwnerPreview,
    IReadOnlyList<string> PhotoUrls,
    IReadOnlyList<MenuItem> Items,
    bool DeliversToYou,
    bool HasRequestedDelivery,
    string HomeSocietyName,
    IReadOnlyList<string> DeliverySocieties);

public sealed record MenuItem(
    Guid Id,
    string Name,
    string? Description,
    decimal Price,
    bool? IsVeg,
    string? PhotoUrl,
    bool IsSoldOut,
    int? RemainingToday);

/// <summary>
/// What anyone with the kitchen's link sees, signed in or not (shared on WhatsApp): the kitchen, where it
/// delivers and its menu. No charges, which depend on the viewer's society.
/// </summary>
public sealed record PublicKitchen(
    Guid Id,
    string Name,
    string? Description,
    string CategoryName,
    string HomeSocietyName,
    IReadOnlyList<string> DeliverySocieties,
    bool OrderingEnabled,
    bool IsOpenNow,
    string OpensAt,
    string ClosesAt,
    string? FssaiNumber,
    IReadOnlyList<string> PhotoUrls,
    IReadOnlyList<MenuItem> Items);
