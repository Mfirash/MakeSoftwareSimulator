import { createComponent } from "./reactor.js";
import {
  INTRO_TEXT,
  createTopTerminal,
  getDiminishingMoodGain,
  getMoodLabel,
  getMoodEfficiency,
  getRank,
  getStorageCapacity,
  getTempCapacity,
  getDatacenterOutput,
  nextLogId,
} from "./rules.js";
import { renderUI } from "./ui.js";

export const initialGameState = {
  mood: 100,
  cash: 1000,
  lines: 3,
  softwares: 0,
  bonus: 1,
  days: 0,
  tempResearch: 0,
  storedResearch: 0,
  sysadmin: false,
  processor: 1,
  memory: 1,
  storage: 1,
  commandText: "",
  secondsInput: "2",
  confirmExit: false,
  isWorking: false,
  manager: false,
  executive: false,
  managers:  0,  
  researchers: 0,
  workers: 0,
};

export const initialProjectsState = {
  microquantumcomputer: false, // research server upgrade adds in a new tab to buy quantum processors that multiply research by a small amount 
  megaserver: false, // research server upgrade that multiply research speed by a  small amount
  supercomputer: false, // massivly upgrade research server by about x5
  datacenter: false, // produces 1 research every  second
  datacenteramount: 0,
  fabfactory: false, // produces a chip every second to sell or upgrade
  fabamount: 0,
  processors: 0,
  datacenterram: 0,
  ddrchips: 0,
}

const PROJECT_DEFINITIONS = {
  microquantumcomputer: {
    name: "Micro Quantum Computer",
    researchCost: 250,
    cashCost: 1000,
  },
  megaserver: {
    name: "Mega Server",
    researchCost: 750,
    cashCost: 2500,
  },
  supercomputer: {
    name: "Supercomputer",
    researchCost: 3000,
    cashCost: 10000,
  },
  datacenter: {
    name: "Research Datacenter",
    researchCost: 1200,
    cashCost: 4000,
  },
  fabfactory: {
    name: "Chip Fabrication Factory",
    researchCost: 2000,
    cashCost: 5000,
  },
};

export function getHardwareCost(type, state) {
  if (type === "processor") return state.processor * 100;
  if (type === "memory") return state.memory * 80;
  if (type === "storage") return state.storage * 90;
  return 0;
}

export function createGame() {
  let appComponent;
  let terminal;
  let busyTimer = null;
  let workerTimer = null;
  let researcherTimer = null;
  let managerTimer = null;
  let payrollTimer = null;
  let projectTimer = null;
  let activeTab = "main";
  let currentProjectsState = { ...initialProjectsState };
  let currentState = { ...initialGameState };

  function normalizeBonus(state) {
    const numericBonus = Number(state.bonus) || 1;
    return Math.max(1, Math.min(10, numericBonus));
  }

  function getNextBonus(state) {
    return Math.min(10, normalizeBonus(state) + 1);
  }

  function normalizeUnlocks(state) {
    return {
      ...state,
      bonus: normalizeBonus(state),
      sysadmin: state.sysadmin || state.days >= 5,
      manager: state.manager || state.days >= 15,
      executive: state.executive || state.days >= 50,
    };
  }

  function setManagedState(patchOrFn) {
    appComponent.setState((prev) => {
      const next =
        typeof patchOrFn === "function"
          ? patchOrFn(prev)
          : { ...prev, ...patchOrFn };
      return normalizeUnlocks(next);
    });
  }

  function saveGame() {
    const saveData = {
      version: 1,
      savedAt: new Date().toISOString(),
      state: {
        ...currentState,
        isWorking: false,
        confirmExit: false,
        commandText: "",
      },
      projects: { ...currentProjectsState },
      activeTab,
    };

    const blob = new Blob([JSON.stringify(saveData, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `make-software-save-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    pushLog("Saved game as JSON.");
  }

  async function loadGame(file) {
    if (!file) return;

    try {
      const parsed = JSON.parse(await file.text());
      if (
        !parsed ||
        typeof parsed !== "object" ||
        !parsed.state ||
        typeof parsed.state !== "object" ||
        !parsed.projects ||
        typeof parsed.projects !== "object"
      ) {
        throw new Error("Invalid save format.");
      }

      if (busyTimer) {
        clearTimeout(busyTimer);
        busyTimer = null;
      }

      const loadedState = normalizeUnlocks({
        ...initialGameState,
        ...parsed.state,
        isWorking: false,
        confirmExit: false,
        commandText: "",
      });
      const loadedProjects = {
        ...initialProjectsState,
        ...parsed.projects,
      };

      currentProjectsState = loadedProjects;
      activeTab =
        typeof parsed.activeTab === "string" &&
        ["main", "projects", "quantum", "datacenter", "factory"].includes(parsed.activeTab)
          ? parsed.activeTab
          : "main";
      if (activeTab === "projects" && loadedState.days < 20) activeTab = "main";
      if (activeTab === "quantum" && !loadedProjects.microquantumcomputer) activeTab = "main";
      if (activeTab === "datacenter" && !loadedProjects.datacenter) activeTab = "main";
      if (activeTab === "factory" && !loadedProjects.fabfactory) activeTab = "main";

      appComponent.setState(() => loadedState);
      pushLog(`Loaded save file: ${file.name}`);
    } catch (error) {
      pushLog(`Could not load save: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
  }

  window.__game = {
    setState: setManagedState,
    runCmd: (cmd) => handleCommand(cmd, currentState),
    saveGame,
    loadGame,
  };

  function getTotalResearch(state) {
    return state.tempResearch + state.storedResearch;
  }

  function pushLog(message) {
    const entries = Array.isArray(message) ? message : [message];
    const newItems = entries.map((text) => ({
      id: nextLogId(),
      text: String(text),
    }));
    terminal.setLogs((prev) => [...newItems.reverse(), ...prev]);
  }

  function updateGame(updater, logMessage) {
    appComponent.setState((prev) => {
      const next = typeof updater === "function" ? updater(prev) : { ...prev, ...updater };
      const normalizedNext = normalizeUnlocks(next);
      if (logMessage) {
        const msg = typeof logMessage === "function" ? logMessage(normalizedNext, prev) : logMessage;
        queueMicrotask(() => pushLog(msg));
      }
      return normalizedNext;
    });
  }

  function flushTempToStorage(state) {
    const maxStorage = getStorageCapacity(state.storage);
    const freeStorage = Math.max(0, maxStorage - state.storedResearch);
    const moved = Math.min(state.tempResearch, freeStorage);
    return {
      tempResearch: state.tempResearch - moved,
      storedResearch: state.storedResearch + moved,
      moved,
    };
  }

  function getProjectResearchMultiplier() {
    let multiplier = 1;
    if (currentProjectsState.microquantumcomputer) {
      multiplier *= 1.25 + (currentProjectsState.processors - 1) * 0.25;
    }
    if (currentProjectsState.megaserver) multiplier *= 1.5;
    if (currentProjectsState.supercomputer) multiplier *= 5;
    return multiplier;
  }

  function spendResearch(state, amount) {
    const spentFromStored = Math.min(state.storedResearch, amount);
    const remaining = amount - spentFromStored;
    const spentFromTemp = Math.min(state.tempResearch, remaining);
    return {
      tempResearch: state.tempResearch - spentFromTemp,
      storedResearch: state.storedResearch - spentFromStored,
    };
  }

  function addProjectResearch(state, amount) {
    const tempCap = getTempCapacity(state.memory);
    const storageCap = getStorageCapacity(state.storage);
    const roomInTemp = Math.max(0, tempCap - state.tempResearch);
    const addedToTemp = Math.min(amount, roomInTemp);
    const remaining = amount - addedToTemp;
    const roomInStorage = Math.max(0, storageCap - state.storedResearch);
    const addedToStorage = Math.min(remaining, roomInStorage);
    return {
      tempResearch: state.tempResearch + addedToTemp,
      storedResearch: state.storedResearch + addedToStorage,
      added: addedToTemp + addedToStorage,
    };
  }

  function setActiveTab(tab) {
    if (tab === "projects" && currentState.days < 20) return;
    if (tab === "quantum" && !currentProjectsState.microquantumcomputer) return;
    if (tab === "datacenter" && !currentProjectsState.datacenter) return;
    if (tab === "factory" && !currentProjectsState.fabfactory) return;
    activeTab = tab;
    appComponent.setState((prev) => ({ ...prev }));
  }

  function buyQuantumProcessor(state) {
    if (!currentProjectsState.microquantumcomputer) {
      pushLog("Buy the Micro Quantum Computer project first.");
      return;
    }
    const researchCost = 50 + currentProjectsState.processors * 25;
    const cashCost = 250 + currentProjectsState.processors * 100;
    if (getTotalResearch(state) < researchCost) {
      pushLog(`Not enough research for a quantum processor (need ${researchCost}).`);
      return;
    }
    if (state.cash < cashCost) {
      pushLog(`Not enough cash for a quantum processor (need $${cashCost}).`);
      return;
    }
    const remainingResearch = spendResearch(state, researchCost);
    currentProjectsState = {
      ...currentProjectsState,
      processors: currentProjectsState.processors + 1,
    };
    updateGame(
      (prev) => ({
        ...prev,
        cash: prev.cash - cashCost,
        tempResearch: remainingResearch.tempResearch,
        storedResearch: remainingResearch.storedResearch,
      }),
      `Installed Quantum Processor ${currentProjectsState.processors}. Spent ${researchCost} research and $${cashCost}.`
    );
  }

  function buyDatacenterUpgrade(type, state) {
    if (!currentProjectsState.datacenter) {
      pushLog("Buy the Research Datacenter project first.");
      return;
    }
    const isRam = type === "ram";
    const researchCost = isRam ? 350 : 300;
    const cashCost = isRam ? 900 : 800;
    if (getTotalResearch(state) < researchCost) {
      pushLog(`Not enough research (need ${researchCost}).`);
      return;
    }
    if (state.cash < cashCost) {
      pushLog(`Not enough cash (need $${cashCost}).`);
      return;
    }
    const remainingResearch = spendResearch(state, researchCost);
    currentProjectsState = isRam
      ? {
          ...currentProjectsState,
          datacenterram: currentProjectsState.datacenterram + 1,
          datacenteramount: currentProjectsState.datacenteramount + 2,
        }
      : {
          ...currentProjectsState,
          datacenteramount: currentProjectsState.datacenteramount + 1,
        };
    updateGame(
      (prev) => ({
        ...prev,
        cash: prev.cash - cashCost,
        tempResearch: remainingResearch.tempResearch,
        storedResearch: remainingResearch.storedResearch,
      }),
      isRam
        ? "Added a datacenter RAM module. Research output increased by 2/s."
        : "Added a datacenter rack. Research output increased by 1/s."
    );
  }

  function buyFactory(state) {
    if (!currentProjectsState.fabfactory) {
      pushLog("Buy the Chip Fabrication Factory project first.");
      return;
    }
    const researchCost = 200 + currentProjectsState.fabamount * 100;
    const cashCost = 700 + currentProjectsState.fabamount * 300;
    if (getTotalResearch(state) < researchCost) {
      pushLog(`Not enough research for another factory (need ${researchCost}).`);
      return;
    }
    if (state.cash < cashCost) {
      pushLog(`Not enough cash for another factory (need $${cashCost}).`);
      return;
    }
    const remainingResearch = spendResearch(state, researchCost);
    currentProjectsState = {
      ...currentProjectsState,
      fabamount: currentProjectsState.fabamount + 1,
    };
    updateGame(
      (prev) => ({
        ...prev,
        cash: prev.cash - cashCost,
        tempResearch: remainingResearch.tempResearch,
        storedResearch: remainingResearch.storedResearch,
      }),
      `Added fabrication factory ${currentProjectsState.fabamount}. Spent ${researchCost} research and $${cashCost}.`
    );
  }

  function buyProject(projectId, state) {
    if (state.days < 20) {
      pushLog("Projects unlock after Day 20.");
      return;
    }
    const project = PROJECT_DEFINITIONS[projectId];
    if (!project || currentProjectsState[projectId]) {
      pushLog(project ? `${project.name} is already active.` : "Unknown project.");
      return;
    }
    if (getTotalResearch(state) < project.researchCost) {
      pushLog(`Not enough research for ${project.name} (need ${project.researchCost}).`);
      return;
    }
    if (state.cash < project.cashCost) {
      pushLog(`Not enough cash for ${project.name} (need $${project.cashCost}).`);
      return;
    }

    const remainingResearch = spendResearch(state, project.researchCost);
    currentProjectsState = {
      ...currentProjectsState,
      [projectId]: true,
      processors: projectId === "microquantumcomputer"
        ? 1
        : currentProjectsState.processors,
      datacenteramount: projectId === "datacenter" ? 1 : currentProjectsState.datacenteramount,
      fabamount: projectId === "fabfactory" ? 1 : currentProjectsState.fabamount,
    };
    updateGame(
      (prev) => ({
        ...prev,
        cash: prev.cash - project.cashCost,
        tempResearch: remainingResearch.tempResearch,
        storedResearch: remainingResearch.storedResearch,
      }),
      `${project.name} activated! Spent ${project.researchCost} research and $${project.cashCost}.`
    );
  }

  function sellChip(state) {
    if (currentProjectsState.ddrchips <= 0) {
      pushLog("No fabrication chips to sell.");
      return;
    }
    currentProjectsState = {
      ...currentProjectsState,
      ddrchips: currentProjectsState.ddrchips - 1,
    };
    updateGame(
      (prev) => ({ ...prev, cash: prev.cash + 50 }),
      "Sold 1 fabrication chip for $50."
    );
  }

  function runMake(secondsValue, state) {
    if (state.isWorking) {
      pushLog("Already coding right now. Hold on.");
      return;
    }
    const sleepTime = Number.parseInt(secondsValue, 10);
    if (!Number.isInteger(sleepTime) || sleepTime <= 0) {
      pushLog("Invalid input. Enter a positive whole number of seconds.");
      return;
    }

    updateGame(
      (prev) => ({ ...prev, isWorking: true }),
      `Coding for ${sleepTime}s (1 second = 1 line * ${state.bonus} bonus)...`
    );

    busyTimer = setTimeout(() => {
      busyTimer = null;
      appComponent.setState((current) => {
        const moodEfficiency = getMoodEfficiency(current.mood);
        const gainedLines = Math.max(
          1,
          Math.floor(sleepTime * current.bonus * moodEfficiency)
        );
        const nextLines = current.lines + gainedLines;
        const nextMood = Math.max(0, current.mood - 0.5 * moodEfficiency);

        let researchLog = "";
        let nextTempResearch = current.tempResearch;
        if (current.sysadmin) {
          const rawResearch = Math.floor(
            sleepTime *
              current.processor *
              getProjectResearchMultiplier() *
              moodEfficiency
          );
          const tempCap = getTempCapacity(current.memory);
          const roomInTemp = Math.max(0, tempCap - current.tempResearch);
          const addedTemp = Math.min(rawResearch, roomInTemp);
          nextTempResearch = current.tempResearch + addedTemp;
          researchLog = ` | +${addedTemp} temp research (cap ${tempCap})`;
        }

        queueMicrotask(() =>
          pushLog(
            `Made ${gainedLines} lines (${Math.round(moodEfficiency * 100)}% mood efficiency).${researchLog}`
          )
        );
        return {
          ...current,
          isWorking: false,
          lines: nextLines,
          mood: nextMood,
          tempResearch: nextTempResearch,
        };
      });
    }, sleepTime * 1000);
  }

  function runRegister(state) {
    if (state.isWorking) return;
    const flushed = state.sysadmin
      ? flushTempToStorage(state)
      : { tempResearch: state.tempResearch, storedResearch: state.storedResearch, moved: 0 };

    if (state.lines >= 10) {
      const created = Math.floor(state.lines / 10);
      const leftover = state.lines % 10;
      updateGame(
        (prev) => ({
          ...prev,
          softwares: prev.softwares + created,
          lines: leftover,
          tempResearch: flushed.tempResearch,
          storedResearch: flushed.storedResearch,
        }),
        `Registered ${created} software(s). Leftover lines: ${leftover}${flushed.moved > 0 ? ` | Stored ${flushed.moved} research.` : ""}`
      );
    } else {
      updateGame(
        (prev) => ({
          ...prev,
          mood: Math.max(0, prev.mood - 2),
          tempResearch: flushed.tempResearch,
          storedResearch: flushed.storedResearch,
        }),
        "Need at least 10 lines to register software."
      );
    }
  }

  function runStats(state) {
    pushLog(
      [
        "--- STATS ---",
        `Rank: ${getRank(state)}`,
        `Wealth: $${state.cash}`,
        `Mood: ${getMoodLabel(state.mood)} (${state.mood}/100)`,
        `Mood efficiency: ${Math.round(getMoodEfficiency(state.mood) * 100)}%`,
        `Lines made this day: ${state.lines}`,
        `Softwares made this day: ${state.softwares}`,
        `Current bonus multiplier: ${state.bonus}x`,
        `Days: ${state.days}`,
        `Sysadmin unlocked: ${state.sysadmin ? "Yes" : "No"}`,
        `Manager unlocked: ${state.manager ? "Yes" : "No"}`,
        `Executive unlocked: ${state.executive ? "Yes" : "No"}`,
        `Workers hired: ${state.workers}`,
        `Researchers hired: ${state.researchers}`,
        `Manager workers: ${state.mmanagers}`,
        `Research: ${getTotalResearch(state)} (Temp ${state.tempResearch}/${getTempCapacity(state.memory)}, Stored ${state.storedResearch}/${getStorageCapacity(state.storage)})`,
      ].join("\n")
    );
  }

  function runCashout(state, mode = "auto") {
    if (state.isWorking) return;

    const softwareEarned = state.softwares * 5;
    const totalResearch = getTotalResearch(state);
    const researchRate = 10;
    const researchEarned = totalResearch * researchRate;

    const cashResearch =
      mode === "research" ||
      (mode === "auto" && state.softwares === 0 && state.sysadmin && totalResearch > 0);

    if (cashResearch) {
      if (!state.sysadmin) {
        pushLog("Research cashout unlocks once Sysadmin access is active (Day 5+).");
        return;
      }
      if (totalResearch === 0) {
        pushLog("No research to cash out right now.");
        return;
      }
      const nextBonus = getNextBonus(state);
      updateGame(
        (prev) => ({
          ...prev,
          cash: prev.cash + researchEarned,
          bonus: getNextBonus(prev),
          tempResearch: 0,
          storedResearch: 0,
        }),
        `Cashed out ${totalResearch} research for $${researchEarned}! Bonus is now ${nextBonus}x${nextBonus === 10 ? " (maximum)" : ""}.`
      );
      return;
    }
    if (state.softwares === 0) {
      updateGame(
        (prev) => ({ ...prev, mood: Math.max(0, prev.mood - 5) }),
        totalResearch > 0 && state.sysadmin
          ? `Nothing to cash out! Mood dropped. (You have ${totalResearch} research — type "cashout research" if you want to cash that out instead.)`
          : "Nothing to cash out! Mood dropped."
      );
    } else {
      const nextBonus = getNextBonus(state);
      const moodGain = getDiminishingMoodGain(state.mood, 2 + state.softwares);
      updateGame(
        (prev) => ({
          ...prev,
          cash: prev.cash + softwareEarned,
          bonus: getNextBonus(prev),
          softwares: 0,
          mood: Math.min(100, prev.mood + getDiminishingMoodGain(prev.mood, 2 + state.softwares)),
        }),
        `Cashed out for $${softwareEarned}! Bonus is now ${nextBonus}x${nextBonus === 10 ? " (maximum)" : ""}. Mood improved${moodGain > 0 ? ` by ${moodGain}` : ""}.`
      );
    }
  }

  function runEndDay(state) {
    if (state.isWorking) return;
    if (state.bonus > 1) {
      const nextDay = state.days + 1;
      const unlocksSysadmin = nextDay >= 5 && !state.sysadmin;
      const unlocksManager = nextDay >= 15 && !state.manager;
      const unlocksExecutive = nextDay >= 50 && !state.executive;
      const nextSysadmin = state.sysadmin || nextDay >= 5;
      const nextManager = state.manager || nextDay >= 15;
      const nextExecutive = state.executive || nextDay >= 50;
      const flushed = nextSysadmin
        ? flushTempToStorage(state)
        : { tempResearch: state.tempResearch, storedResearch: state.storedResearch, moved: 0 };

      updateGame(
        (prev) => ({
          ...prev,
          mood: 100,
          bonus: 1,
          days: nextDay,
          sysadmin: nextSysadmin,
          manager: nextManager,
          executive: nextExecutive,
          tempResearch: flushed.tempResearch,
          storedResearch: flushed.storedResearch,
        }),
        unlocksExecutive
          ? `Day ${nextDay} complete! Mood restored to 100. EXECUTIVE ACCESS UNLOCKED - worker promotions are now available.`
          : unlocksManager
          ? `Day ${nextDay} complete! Mood restored to 100. MANAGER ACCESS UNLOCKED - worker management panel is now online.`
          : unlocksSysadmin
            ? `Day ${nextDay} complete! Mood restored to 100. SYSADMIN ACCESS UNLOCKED - server hardware panel is now online.`
            : `Day ${nextDay} complete! Mood restored to 100.`
      );
    } else {
      pushLog("You didn't cash out any software today :/");
    }
  }

  function hireWorker(state) {
    if (!state.manager) {
      pushLog("Worker management unlocks on Day 15.");
      return;
    }
    if (state.cash < 100) {
      pushLog("Not enough cash to hire a worker (need $100).");
      return;
    }
    updateGame(
      (prev) => ({
        ...prev,
        cash: prev.cash - 100,
        workers: prev.workers + 1,
      }),
      (next) => `Hired 1 worker for $100. Active workers: ${next.workers}.`
    );
  }

  function fireWorker(state) {
    if (!state.manager) {
      pushLog("Worker management unlocks on Day 15.");
      return;
    }
    if (state.workers <= 0) {
      pushLog("No workers to fire.");
      return;
    }
    updateGame(
      (prev) => ({
        ...prev,
        cash: prev.cash + 50,
        workers: prev.workers - 1,
      }),
      (next) => `Fired 1 worker. Received $50 severance refund. Active workers: ${next.workers}.`
    );
  }

  function promoteWorker(type, state) {
    if (!state.executive) {
      pushLog("Executive worker promotions unlock on Day 50.");
      return;
    }
    if (state.workers <= 0) {
      pushLog("No workers available to promote.");
      return;
    }

    if (type === "researcher") {
      const cost = 500;
      if (state.cash < cost) {
        pushLog(`Not enough cash to promote a researcher (need $${cost}).`);
        return;
      }
      updateGame(
        (prev) => ({
          ...prev,
          cash: prev.cash - cost,
          workers: prev.workers - 1,
          researchers: prev.researchers + 1,
        }),
        (next) => `Promoted 1 worker to Researcher. Researchers: ${next.researchers}.`
      );
      return;
    }

    if (type === "manager") {
      const cost = 1000;
      if (state.cash < cost) {
        pushLog(`Not enough cash to promote a manager (need $${cost}).`);
        return;
      }
      updateGame(
        (prev) => ({
          ...prev,
          cash: prev.cash - cost,
          workers: prev.workers - 1,
          mmanagers: prev.mmanagers + 1,
        }),
        (next) => `Promoted 1 worker to Manager. Managers: ${next.mmanagers}.`
      );
    }
  }

  function buyHardware(type, state) {
    if (state.isWorking) return;
    if (!state.sysadmin) {
      pushLog("Sysadmin hardware unlocks on Day 5.");
      return;
    }
    const cost = getHardwareCost(type, state);
    if (state.cash < cost) {
      pushLog(`Not enough cash to upgrade ${type} (need $${cost}).`);
      return;
    }

    if (type === "processor") {
      updateGame(
        (prev) => ({ ...prev, cash: prev.cash - cost, processor: prev.processor + 1 }),
        (next) => `Upgraded Processor to Lv.${next.processor} (${next.processor} research/s). Spent $${cost}.`
      );
    } else if (type === "memory") {
      updateGame(
        (prev) => ({ ...prev, cash: prev.cash - cost, memory: prev.memory + 1 }),
        (next) => `Upgraded Memory to Lv.${next.memory} (${getTempCapacity(next.memory)} temp research capacity). Spent $${cost}.`
      );
    } else if (type === "storage") {
      updateGame(
        (prev) => ({ ...prev, cash: prev.cash - cost, storage: prev.storage + 1 }),
        (next) => `Upgraded Storage to Lv.${next.storage} (${getStorageCapacity(next.storage)} stored research capacity). Spent $${cost}.`
      );
    }
  }

  function handleCommand(rawInput, state) {
    const cmd = rawInput.trim().toLowerCase();
    if (!cmd) return;
    const resolvedState = state || currentState;

    pushLog(`> ${rawInput.trim()}`);

    if (resolvedState.confirmExit) {
      if (cmd === "y") {
        if (busyTimer) clearTimeout(busyTimer);
        if (workerTimer) clearInterval(workerTimer);
        if (researcherTimer) clearInterval(researcherTimer);
        if (managerTimer) clearInterval(managerTimer);
        if (payrollTimer) clearInterval(payrollTimer);
        if (projectTimer) clearInterval(projectTimer);
        appComponent.setState((prev) => ({ ...prev, confirmExit: false, commandText: "" }));
        pushLog("Exited session. Refresh the page or type a command to start again.");
      } else {
        appComponent.setState((prev) => ({ ...prev, confirmExit: false, commandText: "" }));
        pushLog("Continuing...");
      }
      return;
    }

    if (cmd === "exit") {
      appComponent.setState((prev) => ({ ...prev, confirmExit: true, commandText: "" }));
      pushLog("Are you really sure you want to exit the game? Type Y for Yes, N for No.");
      return;
    }

    if (cmd === "make") runMake(resolvedState.secondsInput, resolvedState);
    else if (cmd === "register") runRegister(resolvedState);
    else if (cmd === "stats") runStats(resolvedState);
    else if (cmd === "cashout" || cmd === "cashout software") runCashout(resolvedState, "software");
    else if (cmd === "cashout research") runCashout(resolvedState, "research");
    else if (cmd === "endday") runEndDay(resolvedState);
    else if (cmd === "credits") pushLog("Programmer/Creator: Muhammad Firash bin muhd nizam");
    else pushLog("Unknown command. Try: make, register, stats, cashout, cashout research, endday, exit");

    appComponent.setState((prev) => ({ ...prev, commandText: "" }));
  }

  const actions = {
    setState: setManagedState,
    saveGame,
    loadGame,
    runMake,
    runRegister,
    runStats,
    runCashout,
    runEndDay,
    buyHardware,
    hireWorker,
    fireWorker,
    promoteWorker,
    handleCommand,
    setActiveTab,
    getActiveTab: () => activeTab,
    getProjectsState: () => currentProjectsState,
    getProjectDefinitions: () => PROJECT_DEFINITIONS,
    buyProject,
    sellChip,
    buyQuantumProcessor,
    buyDatacenterUpgrade,
    buyFactory,
  };

  const rootElement = document.getElementById("app");
  appComponent = createComponent({
    state: initialGameState,
    render: (state) => {
      currentState = state;
      const tree = renderUI(state, actions);
      queueMicrotask(() => {
        const slot = document.getElementById("terminal-slot");
        if (slot && !terminal) {
          terminal = createTopTerminal({
            container: slot,
            initialLogs: [...INTRO_TEXT].reverse().map((text) => ({
              id: nextLogId(),
              text,
            })),
          });
        }
      });
      return tree;
    },
    container: rootElement,
  });

  workerTimer = setInterval(() => {
    if (currentState.workers > 0) {
      appComponent.setState((prev) => {
        const workerOutput = prev.workers > 0
          ? Math.max(1, Math.floor(prev.workers * getMoodEfficiency(prev.mood)))
          : 0;
        return {
          ...prev,
          lines: prev.lines + workerOutput,
        };
      });
    }
  }, 1000);

  researcherTimer = setInterval(() => {
    if (currentState.researchers > 0) {
      appComponent.setState((prev) => {
        const gained = addProjectResearch(prev, prev.researchers);
        const flushed = prev.sysadmin
          ? flushTempToStorage({
              ...prev,
              tempResearch: gained.tempResearch,
              storedResearch: gained.storedResearch,
            })
          : {
              tempResearch: gained.tempResearch,
              storedResearch: gained.storedResearch,
            };
        const created = Math.floor(prev.lines / 10);
        const leftover = prev.lines % 10;
        if (created > 0) {
          queueMicrotask(() =>
            pushLog(
              `Researchers registered ${created} software(s). Leftover lines: ${leftover}.`
            )
          );
        }
        return {
          ...prev,
          tempResearch: flushed.tempResearch,
          storedResearch: flushed.storedResearch,
          softwares: prev.softwares + created,
          lines: leftover,
        };
      });
    }
  }, 10000);

  managerTimer = setInterval(() => {
    if (currentState.mmanagers > 0) {
      appComponent.setState((prev) => {
        if (prev.softwares <= 0) return prev;
        const softwareEarned = prev.softwares * 5;
        const moodGain = getDiminishingMoodGain(prev.mood, 2 + prev.softwares);
        const nextBonus = getNextBonus(prev);
        queueMicrotask(() =>
          pushLog(
            `Manager auto-cashed out ${prev.softwares} software(s) for $${softwareEarned}! Bonus is now ${nextBonus}x.`
          )
        );
        return {
          ...prev,
          cash: prev.cash + softwareEarned,
          bonus: nextBonus,
          softwares: 0,
          mood: Math.min(100, prev.mood + moodGain),
        };
      });
    }
  }, 20000);

  payrollTimer = setInterval(() => {
    if (currentState.workers > 0) {
      appComponent.setState((prev) => ({
        ...prev,
        cash: prev.cash - prev.workers,
      }));
    }
  }, 10000);

  projectTimer = setInterval(() => {
    if (currentProjectsState.datacenter && currentState.sysadmin) {
      appComponent.setState((prev) => {
        const datacenterOutput = getDatacenterOutput(
          prev,
          currentProjectsState.datacenteramount
        );
        const gained = addProjectResearch(prev, datacenterOutput);
        return {
          ...prev,
          tempResearch: gained.tempResearch,
          storedResearch: gained.storedResearch,
        };
      });
    }
    if (currentProjectsState.fabfactory) {
      currentProjectsState = {
        ...currentProjectsState,
        ddrchips: currentProjectsState.ddrchips + currentProjectsState.fabamount,
      };
      appComponent.setState((prev) => ({ ...prev }));
    }
  }, 1000);
}

createGame();
