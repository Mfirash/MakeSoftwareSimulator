import { widget, createComponent } from "./reactor.js";

export const INTRO_TEXT = [
  "Make software simulator — A CLI game",
  '"In a world where Felines became intelligent instead of apes..." (Yes Human Collin exists in another universe)',
  "Year 2040: The era where space travel is getting better and newer spaceship design.",
  "You are Collin(Collin Yard), a sassy British male computer scientist and programmer. You are a senior developer at Nanocorp. You have made several programs in the past.",
  "You work at Nanocorp, a public corporation known for making fast CPUs and working in Aerospace, Computing, Defense and Hard drives.",
  "Your father is the CEO of Nanocorp, a retired military commander and engineer. His name is George(George Mono).",
];

export function getMoodLabel(mood) {
  if (mood >= 90) return "Happy";
  if (mood >= 51) return "Neutral";
  if (mood >= 41) return "Gloomy";
  if (mood >= 21) return "Sad";
  return "Depressed";
}

export function getMoodEfficiency(mood) {
  const normalizedMood = Math.max(0, Math.min(100, Number(mood) || 0));
  if (normalizedMood >= 70) return 1;

  // Mood at 70 or above has full efficiency. Below 70, efficiency decreases
  // linearly to a 35% floor at zero mood.
  return 0.35 + 0.65 * (normalizedMood / 70);
}

export function getRank(state) {
  const days = Math.max(0, Number(state?.days) || 0);
  if (days >= 50) return "Executive Scientific Officer";
  if (days >= 30) return "Management Officer";
  if (days >= 15) return "Recruiter";
  return "Developer";
}

export function getDiminishingMoodGain(mood, amount) {
  const normalizedMood = Math.max(0, Math.min(100, Number(mood) || 0));
  const remainingHeadroom = 1 - normalizedMood / 100;
  return Math.round((amount * (0.25 + remainingHeadroom * 0.75)) * 10) / 10;
}

export function getTempCapacity(memoryLevel) {
  return memoryLevel * 10;
}

export function getStorageCapacity(storageLevel) {
  return storageLevel * 25;
}

export function getDatacenterOutput(state, baseOutput) {
  const processorLevel = Math.max(1, Number(state.processor) || 1);
  const memoryLevel = Math.max(1, Number(state.memory) || 1);
  const storageLevel = Math.max(1, Number(state.storage) || 1);
  const hardwareBonus =
    (processorLevel - 1) + (memoryLevel - 1) + (storageLevel - 1);
  return Math.max(0, Number(baseOutput) || 0) + hardwareBonus;
}

export function createTopTerminal({ container, initialLogs = [] }) {
  let prevLength = initialLogs.length;
  let component;

  function renderTerminal(state) {
    return widget(
      "div",
      {
        style: {
          height: "140px",
          overflowY: "auto",
          padding: "8px 12px",
          border: "1px solid #ccc",
          fontFamily: "monospace",
          fontSize: "13px",
          lineHeight: 1.45,
          background: "#fafafa",
        },
        ariaLive: "polite",
      },
      state.logs.map((entry, index) =>
        widget(
          "div",
          {
            key: entry.id,
            style: {
              opacity: index === 0 ? 1 : index < 3 ? 0.72 : 0.42,
              fontWeight: index === 0 ? 600 : 400,
              whiteSpace: "pre-wrap",
            },
          },
          index === 0 ? "> " : "  ",
          entry.text
        )
      )
    );
  }

  function syncScroll(logs) {
    if (logs.length !== prevLength) {
      prevLength = logs.length;
      const rootEl = container.firstElementChild;
      if (rootEl) {
        rootEl.scrollTop = 0;
      }
    }
  }

  component = createComponent({
    state: { logs: initialLogs },
    render: (state, setState) => {
      queueMicrotask(() => syncScroll(state.logs));
      return renderTerminal(state, setState);
    },
    container,
  });

  return {
    setLogs(nextLogs) {
      component?.setState?.((prev) => ({
        ...prev,
        logs: typeof nextLogs === "function" ? nextLogs(prev.logs) : nextLogs,
      }));
    },
  };
}

let logId = 1;

export function nextLogId() {
  return logId++;
}