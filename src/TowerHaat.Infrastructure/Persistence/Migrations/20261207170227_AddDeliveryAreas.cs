using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TowerHaat.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddDeliveryAreas : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Businesses_Societies_SocietyId",
                table: "Businesses");

            migrationBuilder.DropForeignKey(
                name: "FK_BusinessPhotos_Societies_SocietyId",
                table: "BusinessPhotos");

            migrationBuilder.DropForeignKey(
                name: "FK_CatalogItems_Societies_SocietyId",
                table: "CatalogItems");

            migrationBuilder.DropForeignKey(
                name: "FK_OrderItems_Societies_SocietyId",
                table: "OrderItems");

            migrationBuilder.DropForeignKey(
                name: "FK_Orders_Societies_SocietyId",
                table: "Orders");

            migrationBuilder.DropForeignKey(
                name: "FK_OrderStatusChanges_Societies_SocietyId",
                table: "OrderStatusChanges");

            migrationBuilder.DropForeignKey(
                name: "FK_Payments_Societies_SocietyId",
                table: "Payments");

            migrationBuilder.DropIndex(
                name: "IX_Payments_SocietyId",
                table: "Payments");

            migrationBuilder.DropIndex(
                name: "IX_OrderStatusChanges_SocietyId",
                table: "OrderStatusChanges");

            migrationBuilder.DropIndex(
                name: "IX_OrderItems_SocietyId",
                table: "OrderItems");

            migrationBuilder.DropIndex(
                name: "IX_CatalogItems_SocietyId",
                table: "CatalogItems");

            migrationBuilder.DropIndex(
                name: "IX_BusinessPhotos_SocietyId",
                table: "BusinessPhotos");

            migrationBuilder.DropIndex(
                name: "IX_Businesses_SocietyId",
                table: "Businesses");

            migrationBuilder.DropColumn(
                name: "SocietyId",
                table: "Payments");

            migrationBuilder.DropColumn(
                name: "SocietyId",
                table: "OrderStatusChanges");

            migrationBuilder.DropColumn(
                name: "SocietyId",
                table: "OrderItems");

            migrationBuilder.DropColumn(
                name: "SocietyId",
                table: "CatalogItems");

            migrationBuilder.DropColumn(
                name: "SocietyId",
                table: "BusinessPhotos");

            migrationBuilder.RenameColumn(
                name: "SocietyId",
                table: "Orders",
                newName: "CustomerSocietyId");

            migrationBuilder.RenameIndex(
                name: "IX_Orders_SocietyId",
                table: "Orders",
                newName: "IX_Orders_CustomerSocietyId");

            migrationBuilder.RenameColumn(
                name: "SocietyId",
                table: "Businesses",
                newName: "HomeSocietyId");

            migrationBuilder.RenameIndex(
                name: "IX_Businesses_SocietyId_Status",
                table: "Businesses",
                newName: "IX_Businesses_HomeSocietyId_Status");

            migrationBuilder.AddColumn<string>(
                name: "SocietyName",
                table: "Orders",
                type: "nvarchar(120)",
                maxLength: 120,
                nullable: false,
                defaultValue: "");

            migrationBuilder.CreateTable(
                name: "DeliveryAreas",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    BusinessId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    SocietyId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    DeliveryCharge = table.Column<decimal>(type: "decimal(10,2)", precision: 10, scale: 2, nullable: true),
                    MinOrderValue = table.Column<decimal>(type: "decimal(10,2)", precision: 10, scale: 2, nullable: true),
                    AddedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DeliveryAreas", x => x.Id);
                    table.ForeignKey(
                        name: "FK_DeliveryAreas_Businesses_BusinessId",
                        column: x => x.BusinessId,
                        principalTable: "Businesses",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_DeliveryAreas_Societies_SocietyId",
                        column: x => x.SocietyId,
                        principalTable: "Societies",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "DeliveryRequests",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    BusinessId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    SocietyId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    UserId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    FulfilledAt = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DeliveryRequests", x => x.Id);
                    table.ForeignKey(
                        name: "FK_DeliveryRequests_Businesses_BusinessId",
                        column: x => x.BusinessId,
                        principalTable: "Businesses",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_DeliveryRequests_Societies_SocietyId",
                        column: x => x.SocietyId,
                        principalTable: "Societies",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_DeliveryRequests_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            // Every existing kitchen delivers to its own society. Its id doubles as the area's id,
            // so the statement stays plain SQL that SQL Server, PostgreSQL and SQLite all run.
            migrationBuilder.Sql(
                "INSERT INTO DeliveryAreas (Id, BusinessId, SocietyId, AddedAt) " +
                "SELECT Id, Id, HomeSocietyId, CreatedAt FROM Businesses");

            // Orders so far were placed in the kitchen's society; keep its name with the address.
            migrationBuilder.Sql(
                "UPDATE Orders SET SocietyName = " +
                "(SELECT Name FROM Societies WHERE Societies.Id = Orders.CustomerSocietyId)");

            migrationBuilder.CreateIndex(
                name: "IX_DeliveryAreas_BusinessId_SocietyId",
                table: "DeliveryAreas",
                columns: new[] { "BusinessId", "SocietyId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_DeliveryAreas_SocietyId",
                table: "DeliveryAreas",
                column: "SocietyId");

            migrationBuilder.CreateIndex(
                name: "IX_DeliveryRequests_BusinessId_SocietyId",
                table: "DeliveryRequests",
                columns: new[] { "BusinessId", "SocietyId" });

            migrationBuilder.CreateIndex(
                name: "IX_DeliveryRequests_BusinessId_UserId",
                table: "DeliveryRequests",
                columns: new[] { "BusinessId", "UserId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_DeliveryRequests_SocietyId",
                table: "DeliveryRequests",
                column: "SocietyId");

            migrationBuilder.CreateIndex(
                name: "IX_DeliveryRequests_UserId",
                table: "DeliveryRequests",
                column: "UserId");

            migrationBuilder.AddForeignKey(
                name: "FK_Businesses_Societies_HomeSocietyId",
                table: "Businesses",
                column: "HomeSocietyId",
                principalTable: "Societies",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_Orders_Societies_CustomerSocietyId",
                table: "Orders",
                column: "CustomerSocietyId",
                principalTable: "Societies",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Businesses_Societies_HomeSocietyId",
                table: "Businesses");

            migrationBuilder.DropForeignKey(
                name: "FK_Orders_Societies_CustomerSocietyId",
                table: "Orders");

            migrationBuilder.DropTable(
                name: "DeliveryAreas");

            migrationBuilder.DropTable(
                name: "DeliveryRequests");

            migrationBuilder.DropColumn(
                name: "SocietyName",
                table: "Orders");

            migrationBuilder.RenameColumn(
                name: "CustomerSocietyId",
                table: "Orders",
                newName: "SocietyId");

            migrationBuilder.RenameIndex(
                name: "IX_Orders_CustomerSocietyId",
                table: "Orders",
                newName: "IX_Orders_SocietyId");

            migrationBuilder.RenameColumn(
                name: "HomeSocietyId",
                table: "Businesses",
                newName: "SocietyId");

            migrationBuilder.RenameIndex(
                name: "IX_Businesses_HomeSocietyId_Status",
                table: "Businesses",
                newName: "IX_Businesses_SocietyId_Status");

            migrationBuilder.AddColumn<Guid>(
                name: "SocietyId",
                table: "Payments",
                type: "uniqueidentifier",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<Guid>(
                name: "SocietyId",
                table: "OrderStatusChanges",
                type: "uniqueidentifier",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<Guid>(
                name: "SocietyId",
                table: "OrderItems",
                type: "uniqueidentifier",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<Guid>(
                name: "SocietyId",
                table: "CatalogItems",
                type: "uniqueidentifier",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<Guid>(
                name: "SocietyId",
                table: "BusinessPhotos",
                type: "uniqueidentifier",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.CreateIndex(
                name: "IX_Payments_SocietyId",
                table: "Payments",
                column: "SocietyId");

            migrationBuilder.CreateIndex(
                name: "IX_OrderStatusChanges_SocietyId",
                table: "OrderStatusChanges",
                column: "SocietyId");

            migrationBuilder.CreateIndex(
                name: "IX_OrderItems_SocietyId",
                table: "OrderItems",
                column: "SocietyId");

            migrationBuilder.CreateIndex(
                name: "IX_CatalogItems_SocietyId",
                table: "CatalogItems",
                column: "SocietyId");

            migrationBuilder.CreateIndex(
                name: "IX_BusinessPhotos_SocietyId",
                table: "BusinessPhotos",
                column: "SocietyId");

            migrationBuilder.CreateIndex(
                name: "IX_Businesses_SocietyId",
                table: "Businesses",
                column: "SocietyId");

            // Child rows take their society back from their kitchen or order (plain SQL, any provider).
            migrationBuilder.Sql("UPDATE BusinessPhotos SET SocietyId = (SELECT SocietyId FROM Businesses WHERE Businesses.Id = BusinessPhotos.BusinessId)");
            migrationBuilder.Sql("UPDATE CatalogItems SET SocietyId = (SELECT SocietyId FROM Businesses WHERE Businesses.Id = CatalogItems.BusinessId)");
            migrationBuilder.Sql("UPDATE OrderItems SET SocietyId = (SELECT SocietyId FROM Orders WHERE Orders.Id = OrderItems.OrderId)");
            migrationBuilder.Sql("UPDATE OrderStatusChanges SET SocietyId = (SELECT SocietyId FROM Orders WHERE Orders.Id = OrderStatusChanges.OrderId)");
            migrationBuilder.Sql("UPDATE Payments SET SocietyId = (SELECT SocietyId FROM Orders WHERE Orders.Id = Payments.OrderId)");

            migrationBuilder.AddForeignKey(
                name: "FK_Businesses_Societies_SocietyId",
                table: "Businesses",
                column: "SocietyId",
                principalTable: "Societies",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_BusinessPhotos_Societies_SocietyId",
                table: "BusinessPhotos",
                column: "SocietyId",
                principalTable: "Societies",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_CatalogItems_Societies_SocietyId",
                table: "CatalogItems",
                column: "SocietyId",
                principalTable: "Societies",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_OrderItems_Societies_SocietyId",
                table: "OrderItems",
                column: "SocietyId",
                principalTable: "Societies",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_Orders_Societies_SocietyId",
                table: "Orders",
                column: "SocietyId",
                principalTable: "Societies",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_OrderStatusChanges_Societies_SocietyId",
                table: "OrderStatusChanges",
                column: "SocietyId",
                principalTable: "Societies",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_Payments_Societies_SocietyId",
                table: "Payments",
                column: "SocietyId",
                principalTable: "Societies",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }
    }
}
