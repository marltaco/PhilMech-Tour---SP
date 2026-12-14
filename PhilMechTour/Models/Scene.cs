namespace PhilMechTour.Models;

public class Scene
{
    public int SceneId { get; set; }
    public int BuildingId { get; set; }
    public string SceneKey { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public int FloorNumber { get; set; } = 1;
    public string ImagePath { get; set; } = string.Empty;
    public double InitialPitch { get; set; }
    public double InitialYaw { get; set; }
    public bool IsEntryScene { get; set; }

    public Building Building { get; set; } = null!;
    public ICollection<Destination> Destinations { get; set; } = new List<Destination>();
}