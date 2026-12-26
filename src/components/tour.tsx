"use client";
import { driver } from "driver.js";
import { useRouter } from "next/navigation";
import { Compass } from "lucide-react";
import { Button } from "./ui/button";

// Next can keep earlier routes mounted under hidden containers.
function visibleTarget(selector: string) {
  return Array.from(document.querySelectorAll(selector)).find((el) => {
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && !el.closest("[hidden],[inert]");
  });
}
function fitTarget(target: Element) {
  const { top, bottom, left, right } = target.getBoundingClientRect();
  const roomBeside = Math.max(left, window.innerWidth - right) >= 350;
  const roomAbove = top >= 245;
  const roomBelow = window.innerHeight - bottom >= 245;
  if (
    top < 12 ||
    bottom > window.innerHeight - 12 ||
    (!roomBeside && !roomAbove && !roomBelow)
  ) {
    target.scrollIntoView({
      block: roomBeside ? "center" : "start",
      inline: "nearest",
      behavior: "instant",
    });
  }
}

const stops = [
  {
    path: "/",
    element: "#grafana-operations",
    title: "Start with Trading Operations",
    description:
      "TradePulse simulates one hour of trading. This card opens the order breakdown in Grafana. The tour stays here and follows one delayed order.",
    next: "Find the spike",
  },
  {
    path: "/",
    element: "#grafana-performance",
    title: "Spot the delay at 10:32",
    description:
      "Use this dashboard to see how long orders waited for their first trade. At 10:32 IST, the slowest 1% waited over 40 ms. Let’s follow the alert.",
    next: "See the alert",
  },
  {
    path: "/incidents?incident=LAT-01",
    element: "#alert-timeline",
    title: "Follow the alert",
    description:
      "The delay had to stay above 40 ms for a full minute before the alert fired. It cleared once the slow orders left the calculation.",
    next: "Find orders",
  },
  {
    path: "/orders?incident=LAT-01&q=O-1042",
    element: "#affected-orders",
    title: "Inspect an affected order",
    description:
      "O-1042 took 48.6 ms to reach its first fill, above the 40 ms threshold. Open the order to see how the 100 shares traded.",
    next: "Open O-1042",
  },
  {
    path: "/orders/O-1042?incident=LAT-01",
    element: "#order-events",
    title: "One order, two fills",
    description:
      "The first 40 shares traded after 48.6 ms. The remaining 60 traded after 62 ms from submission. Only the first delay counts toward P99.",
    next: "Compare records",
  },
  {
    path: "/reconciliation",
    element: "#closing-mismatch",
    title: "Check the closing records",
    description:
      "A separate order, O-7501, shows 100 shares internally and 80 at the simulated exchange. Reconciliation flags the 20-share difference for review.",
    next: "View report",
  },
  {
    path: "/reports",
    element: "#report-actions",
    title: "Save the session report",
    description:
      "Download the closing figures and open discrepancies as a CSV or print them to PDF. For a breakdown by stock or strategy, open Post-trade Analytics in Grafana.",
    next: "See the evidence",
  },
  {
    path: "/architecture",
    element: "#run-history",
    title: "Verify the alert",
    description: "Run 2 replayed the simulated delay through Grafana Cloud. The times here show the real test. Below the timeline you can inspect both messages in Slack and Gmail.",
    next: "Go to replay",
  },
  {
    path: "/simulation",
    element: "#replay-controls",
    title: "Try a private replay",
    description:
      "Select Finish, then Start to replay the delay in 36 seconds. Simulation Lab runs privately in this tab. It sends no alerts and leaves the shared Grafana replay unchanged.",
  },
];
export function TourButton({
  compact = false,
  closeDrawer,
}: {
  compact?: boolean;
  closeDrawer?: () => void;
}) {
  const router = useRouter();
  function start() {
    const tour = driver({
      steps: stops.map(({ element, title, description, next }) => ({
        // Driver retries unresolved targets while a route is loading.
        element: () => visibleTarget(element)!,
        popover: { title, description, nextBtnText: next ?? "Finish" },
      })),
      showProgress: true,
      progressText: "{{current}} of {{total}}",
      prevBtnText: "Back",
      doneBtnText: "Finish",
      closeBtnLabel: "End tour",
      popoverClass: "trade-tour",
      stageRadius: 12,
      stagePadding: 6,
      animate: false,
      scrollIntoView: false,
      onHighlightStarted: (target) => {
        if (target) fitTarget(target);
      },
      onHighlighted: (target, _, { signal }) => {
        if (!target) return;
        requestAnimationFrame(() => {
          if (signal?.aborted || !target.isConnected || !tour.isActive())
            return;
          fitTarget(target);
          tour.refresh();
        });
      },
      disableActiveInteraction: true,
      waitForElement: 15000,
      onNextClick: (_, __, { index }) => visit((index ?? 0) + 1),
      onPrevClick: (_, __, { index }) => visit((index ?? 0) - 1),
      onElementMissing: () => {
        tour.destroy();
        return false;
      },
      onDestroyed: () => window.removeEventListener("popstate", exit),
    });
    function exit() {
      tour.destroy();
    }
    function visit(index: number) {
      if (index < 0) return;
      if (!stops[index]) return exit();
      if (!visibleTarget(stops[index].element))
        router.push(stops[index].path, { scroll: false });
      tour.moveTo(index);
    }
    window.addEventListener("popstate", exit);
    if (!visibleTarget(stops[0].element))
      router.push(stops[0].path, { scroll: false });
    tour.drive();
  }
  return (
    <Button
      variant="ghost"
      size={compact ? "icon" : "default"}
      className={compact ? "" : "w-full justify-start"}
      title={compact ? "Take a tour" : undefined}
      aria-label="Take a tour"
      onClick={() => {
        if (!closeDrawer) return start();
        closeDrawer();
        requestAnimationFrame(start);
      }}
    >
      <Compass />
      {!compact && "Take a tour"}
    </Button>
  );
}
