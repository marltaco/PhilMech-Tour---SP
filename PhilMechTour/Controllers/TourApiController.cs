using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PhilMechTour.Data;

namespace PhilMechTour.Controllers;

[ApiController]
[Route("api/tour")]
public class TourApiController : ControllerBase
{
    private readonly AppDbContext _db;

    public TourApiController(AppDbContext db) => _db = db;

    // GET /api/tour/buildings (Powers the Leaflet campus map & SHOW LIST drawer)
    [HttpGet("buildings")]
    public async Task<IActionResult> GetBuildings()
    {
        var buildings = await _db.Buildings
            .Include(b => b.Scenes)
                .ThenInclude(s => s.Destinations)
            .OrderBy(b => b.Name)
            .Select(b => new
            {
                b.BuildingId,
                b.Code,
                b.Name,
                Category = b.Category ?? "General",
                b.FloorCount,
                b.Latitude,
                b.Longitude,
                b.IsCompleted,
                RoomCount = b.Scenes.SelectMany(s => s.Destinations).Count(),
                Destinations = b.Scenes
                    .SelectMany(s => s.Destinations)
                    .Select(d => new
                    {
                        d.DestinationId,
                        d.Code,
                        d.Name,
                        d.Scene.FloorNumber
                    })
                    .ToList()
            })
            .ToListAsync();

        return Ok(buildings);
    }

    // GET /api/tour/building/1 (Loads a building's 360° scenes when a map pin is clicked)
    [HttpGet("building/{buildingId:int}")]
    public async Task<IActionResult> GetBuildingTour(int buildingId)
    {
        var building = await _db.Buildings
            .Include(b => b.Scenes)
                .ThenInclude(s => s.Destinations)
                    .ThenInclude(d => d.RouteSteps)
            .FirstOrDefaultAsync(b => b.BuildingId == buildingId);

        if (building is null || !building.Scenes.Any()) return NotFound();

        var entryScene = building.Scenes.FirstOrDefault(s => s.IsEntryScene)
                         ?? building.Scenes.First();

        var allSteps = building.Scenes
            .SelectMany(s => s.Destinations)
            .SelectMany(d => d.RouteSteps)
            .ToList();

        var pannellumScenes = new Dictionary<string, object>();

        foreach (var scene in building.Scenes)
        {
            var hotSpots = new List<object>();

            foreach (var step in allSteps.Where(r => r.SceneKey == scene.SceneKey && !string.IsNullOrEmpty(r.NextSceneKey)))
            {
                hotSpots.Add(new
                {
                    pitch = step.ArrowPitch,
                    yaw = step.ArrowYaw,
                    type = "scene",
                    text = step.Instruction,
                    sceneId = step.NextSceneKey,
                    cssClass = "gold-arrow-hotspot"
                });
            }

            foreach (var prevStep in allSteps.Where(r => r.NextSceneKey == scene.SceneKey))
            {
                var backYaw = prevStep.ArrowYaw > 0 ? prevStep.ArrowYaw - 180 : prevStep.ArrowYaw + 180;
                hotSpots.Add(new
                {
                    pitch = -2,
                    yaw = backYaw,
                    type = "scene",
                    text = "Go back to previous area",
                    sceneId = prevStep.SceneKey,
                    cssClass = "back-arrow-hotspot"
                });
            }

            foreach (var dest in scene.Destinations)
            {
                hotSpots.Add(new
                {
                    pitch = dest.TargetPitch,
                    yaw = dest.TargetYaw,
                    type = "info",
                    text = $"{dest.Code} — {dest.Name}",
                    cssClass = "destination-pin-hotspot"
                });
            }

            pannellumScenes[scene.SceneKey] = new
            {
                title = scene.Title,
                type = "equirectangular",
                panorama = scene.ImagePath,
                pitch = scene.InitialPitch,
                yaw = scene.InitialYaw,
                hotSpots
            };
        }

        return Ok(new
        {
            building = new { building.BuildingId, building.Code, building.Name },
            steps = Array.Empty<object>(),
            pannellumConfig = new
            {
                @default = new
                {
                    firstScene = entryScene.SceneKey,
                    autoLoad = true,
                    sceneFadeDuration = 600
                },
                scenes = pannellumScenes
            }
        });
    }

    // GET /api/tour/search?q=LAB
    [HttpGet("search")]
    public async Task<IActionResult> Search([FromQuery] string? q = null)
    {
        var query = _db.Destinations
            .Include(d => d.Scene)
            .ThenInclude(s => s.Building)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(q))
        {
            query = query.Where(d =>
                d.Name.Contains(q) ||
                (d.Code != null && d.Code.Contains(q)) ||
                d.Scene.Building.Name.Contains(q));
        }

        var results = await query
            .Take(20)
            .Select(d => new
            {
                d.DestinationId,
                d.Code,
                d.Name,
                BuildingName = d.Scene.Building.Name,
                d.Scene.FloorNumber,
                d.Scene.SceneKey
            })
            .ToListAsync();

        return Ok(results);
    }

    // GET /api/tour/route/1 (Loads guided gold-arrow route to a specific room)
    [HttpGet("route/{destinationId:int}")]
    public async Task<IActionResult> GetGuidedRoute(int destinationId)
    {
        var destination = await _db.Destinations
            .Include(d => d.Scene)
            .Include(d => d.RouteSteps.OrderBy(r => r.StepOrder))
            .FirstOrDefaultAsync(d => d.DestinationId == destinationId);

        if (destination is null) return NotFound();

        var steps = destination.RouteSteps.ToList();
        var sceneKeys = steps.Select(s => s.SceneKey)
            .Append(destination.Scene.SceneKey)
            .Distinct()
            .ToList();

        var scenesFromDb = await _db.Scenes
            .Where(s => sceneKeys.Contains(s.SceneKey))
            .ToDictionaryAsync(s => s.SceneKey);

        var pannellumScenes = new Dictionary<string, object>();

        foreach (var scene in scenesFromDb.Values)
        {
            var hotSpots = new List<object>();

            var step = steps.FirstOrDefault(r => r.SceneKey == scene.SceneKey);
            if (step is not null && !string.IsNullOrEmpty(step.NextSceneKey))
            {
                hotSpots.Add(new
                {
                    pitch = step.ArrowPitch,
                    yaw = step.ArrowYaw,
                    type = "scene",
                    text = step.Instruction,
                    sceneId = step.NextSceneKey,
                    cssClass = "gold-arrow-hotspot"
                });
            }

            var prevStep = steps.FirstOrDefault(r => r.NextSceneKey == scene.SceneKey);
            if (prevStep is not null)
            {
                var backYaw = prevStep.ArrowYaw > 0
                    ? prevStep.ArrowYaw - 180
                    : prevStep.ArrowYaw + 180;

                hotSpots.Add(new
                {
                    pitch = -2,
                    yaw = backYaw,
                    type = "scene",
                    text = "Go back to previous area",
                    sceneId = prevStep.SceneKey,
                    cssClass = "back-arrow-hotspot"
                });
            }

            if (scene.SceneId == destination.SceneId)
            {
                hotSpots.Add(new
                {
                    pitch = destination.TargetPitch,
                    yaw = destination.TargetYaw,
                    type = "info",
                    text = $"{destination.Name} — You have arrived!",
                    cssClass = "destination-pin-hotspot"
                });
            }

            pannellumScenes[scene.SceneKey] = new
            {
                title = scene.Title,
                type = "equirectangular",
                panorama = scene.ImagePath,
                pitch = scene.InitialPitch,
                yaw = scene.InitialYaw,
                hotSpots
            };
        }

        var firstSceneKey = steps.FirstOrDefault()?.SceneKey ?? destination.Scene.SceneKey;

        return Ok(new
        {
            destination = new { destination.DestinationId, destination.Code, destination.Name, destination.Details },
            steps = steps.Select(s => new { s.StepOrder, s.SceneKey, s.Instruction }),
            pannellumConfig = new
            {
                @default = new
                {
                    firstScene = firstSceneKey,
                    autoLoad = true,
                    sceneFadeDuration = 600
                },
                scenes = pannellumScenes
            }
        });
    }
}