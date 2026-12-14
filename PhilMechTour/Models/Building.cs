namespace PhilMechTour.Models;

public class Building
{
    public int BuildingId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Category { get; set; }
    public int FloorCount { get; set; } = 1;
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    public string? ThumbnailPath { get; set; }
    public bool IsCompleted { get; set; }

    public ICollection<Scene> Scenes { get; set; } = new List<Scene>();
}