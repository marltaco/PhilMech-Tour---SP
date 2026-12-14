SELECT b.Code, s.SceneKey, s.ImagePath
FROM dbo.Scenes s
JOIN dbo.Buildings b ON b.BuildingId = s.BuildingId
ORDER BY b.Code;