using Microsoft.AspNetCore.Mvc;

namespace PhilMechTour.Controllers;

public class NavigateController : Controller
{
    public IActionResult Index() => View();
}