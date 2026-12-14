namespace PhilMechTour.Models;

public class RouteStep
{
    public int RouteStepId { get; set; }
    public int DestinationId { get; set; }
    public int StepOrder { get; set; }
    public string SceneKey { get; set; } = string.Empty;
    public double ArrowPitch { get; set; }
    public double ArrowYaw { get; set; }
    public string? NextSceneKey { get; set; }
    public string Instruction { get; set; } = string.Empty;

    public Destination Destination { get; set; } = null!;
}