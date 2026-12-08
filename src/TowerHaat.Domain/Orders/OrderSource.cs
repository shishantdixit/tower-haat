namespace TowerHaat.Domain.Orders;

/// <summary>Where an order came from: the app, or the kitchen owner entering one taken elsewhere.</summary>
public enum OrderSource
{
    App = 0,
    WhatsApp = 1,
    Phone = 2,
    Other = 3,
}
