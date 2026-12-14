namespace PhilMechTour.Models;

public class Destination
{
    public int DestinationId { get; set; }
    public int SceneId { get; set; }
    public string? Code { get; set; }
    public string Name { get; set; } = string.Empty;
    public double TargetPitch { get; set; }
    public double TargetYaw { get; set; }
    public string? Details { get; set; }

    public Scene Scene { get; set; } = null!;
    public ICollection<RouteStep> RouteSteps { get; set; } = new List<RouteStep>();
}