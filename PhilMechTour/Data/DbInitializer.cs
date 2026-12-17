using PhilMechTour.Models;
using Microsoft.EntityFrameworkCore;
namespace PhilMechTour.Data;

public static class DbInitializer
{
    public static void Seed(WebApplication app)
    {
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        db.Database.Migrate();

        // 1. MAIN GATE (keeps your existing LAB-102 guided route working)
        var mainGate = db.Buildings.FirstOrDefault(b => b.Code == "MAIN");
        if (mainGate is null)
        {
            mainGate = new Building
            {
                Code = "MAIN",
                Name = "PHilMech Main Gate",
                Category = "Administration",
                FloorCount = 1,
                Latitude = 15.739795,
                Longitude = 120.939956,
                IsCompleted = true
            };

            var lobbyScene = new Scene
            {
                Building = mainGate,
                SceneKey = "main-lobby",
                Title = "PHilMech Main Gate Entrance",
                FloorNumber = 1,
                ImagePath = "/images/panoramas/lobby.jpg",
                InitialPitch = 0,
                InitialYaw = 0,
                IsEntryScene = true
            };

            var labScene = new Scene
            {
                Building = mainGate,
                SceneKey = "eng-lab",
                Title = "Postharvest Engineering Corridor (1F)",
                FloorNumber = 1,
                ImagePath = "/images/panoramas/lab.jpg",
                InitialPitch = 0,
                InitialYaw = 0
            };

            var labDestination = new Destination
            {
                Scene = labScene,
                Code = "LAB-102",
                Name = "Postharvest Engineering Lab",
                TargetPitch = 0,
                TargetYaw = 10,
                Details = "Primary laboratory for postharvest machinery testing."
            };

            var step1 = new RouteStep
            {
                Destination = labDestination,
                StepOrder = 1,
                SceneKey = "main-lobby",
                ArrowPitch = -2,
                ArrowYaw = 15,
                NextSceneKey = "eng-lab",
                Instruction = "Follow the gold arrow down the hallway toward the Engineering Lab."
            };

            db.AddRange(mainGate, lobbyScene, labScene, labDestination, step1);
        }
        else
        {
            mainGate.Name = "PHilMech Main Gate";
            mainGate.Category = "Administration";
            mainGate.Latitude = 15.739795;
            mainGate.Longitude = 120.939956;
        }

        // 2. FARM MACHINERY SHED / WORKSHOP AREA (updates existing MACH-SHED row)
        var workshop = db.Buildings.FirstOrDefault(b => b.Code == "MACH-SHED");
        if (workshop is not null)
        {
            workshop.Name = "Farm Machinery Shed / Workshop Area";
            workshop.Category = "Machinery & Operations";
            workshop.Latitude = 15.741778;
            workshop.Longitude = 120.938290;
        }
        else
        {
            EnsureBuilding(db, "MACH-SHED", "Farm Machinery Shed / Workshop Area", "Machinery & Operations",
                1, 15.741778, 120.938290, "mach-entry",
                ("MACH-01", "Farm Machinery Workshop Bay", "Postharvest machinery fabrication and demonstration shed."));
        }

        // 3. ADMINISTRATION
        EnsureBuilding(db, "ADMIN", "Admin Building", "Administration",
            2, 15.740120, 120.938732, "admin-entry",
            ("ADMIN-1F", "Administration Main Office", "Office of the Director and administrative services."),
            ("AUDITORIUM", "PHilMech Auditorium", "Main conference and seminar auditorium inside the Admin Building."));

        // 4. RESEARCH & TECHNICAL DIVISIONS
        EnsureBuilding(db, "RND", "R&D Building", "Research & Divisions",
            2, 15.740673, 120.939446, "rnd-entry",
            ("RND-MAIN", "Research & Development Offices", "Postharvest research and development offices."));

        EnsureBuilding(db, "LSD", "LSD Building", "Research & Divisions",
            1, 15.740445, 120.939684, "lsd-entry",
            ("LSD-LAB", "Laboratory Services Division", "Analytical, quality testing, and laboratory services."));

        EnsureBuilding(db, "AMD", "AMD Building", "Research & Divisions",
            1, 15.740901, 120.939820, "amd-entry",
            ("AMD-OFFICE", "Agricultural Mechanization Division", "Agricultural mechanization planning and engineering offices."));

        EnsureBuilding(db, "FMFOD", "FMFOD Building", "Research & Divisions",
            1, 15.741161, 120.940092, "fmfod-entry",
            ("FMFOD-OFFICE", "Facility Management & Field Operations Division", "Field operations and facility management office."));

        EnsureBuilding(db, "BPED", "BPED Building", "Research & Divisions",
            1, 15.740933, 120.940330, "bped-entry",
            ("BPED-OFFICE", "Bio-Process Engineering Division", "Bio-process engineering offices and testing rooms."));

        EnsureBuilding(db, "AMDPC", "AMDPC Building", "Research & Divisions",
            1, 15.741258, 120.939582, "amdpc-entry",
            ("AMDPC-MAIN", "AMDPC Hall & Offices", "Agricultural Machinery Design and Prototyping Center."));

        EnsureBuilding(db, "AFMECHERN", "AFMechERN Building", "Research & Divisions",
            1, 15.741680, 120.939344, "afmechern-entry",
            ("AFMECHERN-MAIN", "AFMechERN Office", "Agricultural and Fisheries Mechanization Research Network building."));

        // 5. TRAINING, HOUSING & SUPPORT FACILITIES
        EnsureBuilding(db, "TMDC", "TMDC Building & Hall", "Training & Facilities",
            2, 15.741258, 120.938834, "tmdc-entry",
            ("TMDC-BLDG", "TMDC Building Offices", "Technology Management and Training Division offices."),
            ("TMDC-HALL", "TMDC Hall", "Main training function hall next to Property Storage."));

        EnsureBuilding(db, "DORM", "Dormitory & Cafeteria", "Training & Facilities",
            2, 15.740575, 120.938256, "dorm-entry",
            ("DORM-MAIN", "PHilMech Dormitory", "Guest and trainee quarters along Manggahan Road."),
            ("CAFE-MAIN", "PHilMech Cafeteria", "Compound dining area connected to the Dormitory."));

        EnsureBuilding(db, "TRAINING", "Training Hall", "Training & Facilities",
            1, 15.740965, 120.938256, "training-entry",
            ("TRAIN-HALL", "Main Training Hall", "Training facility adjacent to the sports courts."));

        EnsureBuilding(db, "PROP-STOR", "Property Storage", "Training & Facilities",
            1, 15.741615, 120.938868, "prop-stor-entry",
            ("PROP-MAIN", "Property & Supply Storage", "Equipment and supply storage facility."));

        // 6. MACHINERY & OPERATIONS
        EnsureBuilding(db, "MOTORPOOL", "Motorpool Building", "Machinery & Operations",
            1, 15.741192, 120.937746, "motorpool-entry",
            ("MOTOR-BAY", "Motorpool & Service Bldg.", "Vehicle maintenance, dispatch, and adjacent utility building."));

        // 7. DEMO FARMS & GROUNDS
        EnsureBuilding(db, "DEMO-A", "Testing & Demo Farm (A)", "Demo Farms",
            1, 15.739665, 120.939208, "demo-a-entry",
            ("FARM-A", "Testing & Demo Farm (A)", "Front-left field testing area along Maharlika Highway."));

        EnsureBuilding(db, "DEMO-B", "Testing & Demo Farm (B)", "Demo Farms",
            1, 15.741616, 120.940296, "demo-b-entry",
            ("FARM-B", "Testing & Demo Farm (B)", "East-side machinery demonstration plots."));

        EnsureBuilding(db, "DEMO-C", "Testing & Demo Farm (C)", "Demo Farms",
            1, 15.742168, 120.939718, "demo-c-entry",
            ("FARM-C", "Testing & Demo Farm (C)", "Northeast field testing and demonstration plots."));

        EnsureBuilding(db, "FISH-POND", "Farm / Fish Pond", "Demo Farms",
            1, 15.740446, 120.940296, "fish-pond-entry",
            ("POND-MAIN", "Farm / Fish Pond Area", "Compound fish pond near the Main Gate and BPED."));

        db.SaveChanges();
    }

    private static void EnsureBuilding(
        AppDbContext db,
        string code,
        string name,
        string category,
        int floorCount,
        double latitude,
        double longitude,
        string entrySceneKey,
        params (string Code, string Name, string Details)[] destinations)
    {
        if (db.Buildings.Any(b => b.Code == code)) return;

        var building = new Building
        {
            Code = code,
            Name = name,
            Category = category,
            FloorCount = floorCount,
            Latitude = latitude,
            Longitude = longitude,
            IsCompleted = true
        };

        var scene = new Scene
        {
            Building = building,
            SceneKey = entrySceneKey,
            Title = $"{name} — Exterior / Entry",
            FloorNumber = 1,
            ImagePath = "/images/panoramas/lobby.jpg",
            InitialPitch = 0,
            InitialYaw = 0,
            IsEntryScene = true
        };

        db.AddRange(building, scene);

        double yawOffset = 0;
        foreach (var dest in destinations)
        {
            db.Destinations.Add(new Destination
            {
                Scene = scene,
                Code = dest.Code,
                Name = dest.Name,
                TargetPitch = 0,
                TargetYaw = yawOffset,
                Details = dest.Details
            });
            yawOffset += 25;
        }
    }
}