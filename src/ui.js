import { widget } from "./reactor.js";
import {
  getMoodLabel,
  getMoodEfficiency,
  getRank,
  getStorageCapacity,
  getTempCapacity,
  getDatacenterOutput,
} from "./rules.js";

function getHardwareCost(type, state) {
  if (type === "processor") return state.processor * 100;
  if (type === "memory") return state.memory * 80;
  if (type === "storage") return state.storage * 90;
  return 0;
}

function getTotalResearch(state) {
  return state.tempResearch + state.storedResearch;
}

function renderProjectsPanel(state, btnStyle, actions) {
  if (state.days < 20) return null;

  const projects = actions.getProjectsState();
  const definitions = actions.getProjectDefinitions();
  const projectIds = [
    "microquantumcomputer",
    "megaserver",
    "supercomputer",
    "datacenter",
    "fabfactory",
  ];

  const cards = projectIds.map((projectId) => {
    const project = definitions[projectId];
    const owned = projects[projectId];
    const totalResearch = getTotalResearch(state);
    const canBuy =
      !owned &&
      totalResearch >= project.researchCost &&
      state.cash >= project.cashCost &&
      !state.isWorking;

    return widget(
      "div",
      {
        key: projectId,
        style: {
          border: "1px solid #ccc",
          padding: "10px",
          background: owned ? "#edf7ee" : "#fff",
        },
      },
      widget("div", { style: { fontWeight: 700, marginBottom: "4px" } }, project.name),
      widget(
        "div",
        { style: { fontSize: "12px", marginBottom: "8px", lineHeight: "1.5" } },
        owned
          ? "Status: Active"
          : `Cost: ${project.researchCost} research + $${project.cashCost}`
      ),
      widget(
        "button",
        {
          style: btnStyle,
          disabled: !canBuy,
          onClick: () => actions.buyProject(projectId, state),
        },
        owned ? "Purchased" : "Fund Project"
      )
    );
  });

  cards.push(
    widget(
      "div",
      {
        key: "fabrication-output",
        style: { border: "1px solid #ccc", padding: "10px", background: "#fff" },
      },
      widget("div", { style: { fontWeight: 700, marginBottom: "4px" } }, "Chip Inventory"),
      widget(
        "div",
        { style: { fontSize: "12px", marginBottom: "8px" } },
        `DDR chips: ${projects.ddrchips}`
      ),
      widget(
        "button",
        {
          style: btnStyle,
          disabled: projects.ddrchips <= 0,
          onClick: () => actions.sellChip(state),
        },
        "Sell Chip ($50)"
      )
    )
  );

  return widget(
    "div",
    {
      key: "projects-panel",
      id: "projects-panel",
      style: {
        padding: "12px",
        border: "1px solid #888",
        background: "#faf7f4",
        marginBottom: "12px",
      },
    },
    widget(
      "div",
      {
        style: {
          display: "flex",
          justifyContent: "space-between",
          marginBottom: "8px",
          fontFamily: "monospace",
          fontSize: "13px",
          fontWeight: 700,
        },
      },
      widget("span", null, "PROJECTS"),
      widget("span", null, `Research: ${getTotalResearch(state)} | Cash: $${state.cash}`)
    ),
    widget(
      "div",
      {
        style: {
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: "8px",
        },
      },
      ...cards
    )
  );
}

function renderUpgradePanel(title, statusItems, upgradeCards) {
  return widget(
    "div",
    {
      style: {
        padding: "12px",
        border: "1px solid #888",
        background: "#f7f4fb",
        marginBottom: "12px",
      },
    },
    widget(
      "div",
      {
        style: {
          display: "flex",
          justifyContent: "space-between",
          marginBottom: "8px",
          fontFamily: "monospace",
          fontSize: "13px",
          fontWeight: 700,
        },
      },
      widget("span", null, title),
      widget("span", null, statusItems.join(" | "))
    ),
    widget(
      "div",
      {
        style: {
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: "8px",
        },
      },
      ...upgradeCards
    )
  );
}

function renderQuantumUpgradePanel(state, btnStyle, actions) {
  const projects = actions.getProjectsState();
  const researchCost = 50 + projects.processors * 25;
  const cashCost = 250 + projects.processors * 100;
  const canBuy =
    getTotalResearch(state) >= researchCost &&
    state.cash >= cashCost &&
    !state.isWorking;
  return renderUpgradePanel(
    "MICRO QUANTUM COMPUTER",
    [`Processors: ${projects.processors}`, `Research: ${getTotalResearch(state)}`],
    [
      widget(
        "div",
        { key: "quantum-processor", style: { border: "1px solid #ccc", padding: "10px", background: "#fff" } },
        widget("div", { style: { fontWeight: 700, marginBottom: "6px" } }, "Quantum Processor"),
        widget("div", { style: { fontSize: "12px", marginBottom: "8px" } }, `Adds 25% research output per coding second`),
        widget("div", { style: { fontSize: "12px", marginBottom: "8px" } }, `Cost: ${researchCost} research + $${cashCost}`),
        widget(
          "button",
          { style: btnStyle, disabled: !canBuy, onClick: () => actions.buyQuantumProcessor(state) },
          "Buy Quantum Processor"
        )
      ),
    ]
  );
}

function renderDatacenterUpgradePanel(state, btnStyle, actions) {
  const projects = actions.getProjectsState();
  const datacenterOutput = getDatacenterOutput(state, projects.datacenteramount);
  const rackCostResearch = 300;
  const rackCostCash = 800;
  const ramCostResearch = 350;
  const ramCostCash = 900;
  const canBuyRack = getTotalResearch(state) >= rackCostResearch && state.cash >= rackCostCash;
  const canBuyRam = getTotalResearch(state) >= ramCostResearch && state.cash >= ramCostCash;
  return renderUpgradePanel(
    "RESEARCH DATACENTER",
    [
      `Output: ${datacenterOutput}/sec`,
      `Processor Lv.${state.processor}`,
      `Memory Lv.${state.memory}`,
      `Storage Lv.${state.storage}`,
      `RAM modules: ${projects.datacenterram}`,
    ],
    [
      widget(
        "div",
        { key: "datacenter-rack", style: { border: "1px solid #ccc", padding: "10px", background: "#fff" } },
        widget("div", { style: { fontWeight: 700, marginBottom: "6px" } }, "Datacenter Rack"),
        widget("div", { style: { fontSize: "12px", marginBottom: "8px" } }, `Adds 1 research/sec | Cost: ${rackCostResearch} research + $${rackCostCash}`),
        widget(
          "button",
          { style: btnStyle, disabled: !canBuyRack, onClick: () => actions.buyDatacenterUpgrade("rack", state) },
          "Buy Rack"
        )
      ),
      widget(
        "div",
        { key: "datacenter-ram", style: { border: "1px solid #ccc", padding: "10px", background: "#fff" } },
        widget("div", { style: { fontWeight: 700, marginBottom: "6px" } }, "Datacenter RAM Module"),
        widget("div", { style: { fontSize: "12px", marginBottom: "8px" } }, `Adds 2 research/sec | Cost: ${ramCostResearch} research + $${ramCostCash}`),
        widget(
          "button",
          { style: btnStyle, disabled: !canBuyRam, onClick: () => actions.buyDatacenterUpgrade("ram", state) },
          "Buy RAM Module"
        )
      ),
    ]
  );
}

function renderFactoryUpgradePanel(state, btnStyle, actions) {
  const projects = actions.getProjectsState();
  const researchCost = 200 + projects.fabamount * 100;
  const cashCost = 700 + projects.fabamount * 300;
  const canBuy = getTotalResearch(state) >= researchCost && state.cash >= cashCost;
  return renderUpgradePanel(
    "CHIP FABRICATION FACTORY",
    [`Factories: ${projects.fabamount}`, `DDR chips: ${projects.ddrchips}`],
    [
      widget(
        "div",
        { key: "new-factory", style: { border: "1px solid #ccc", padding: "10px", background: "#fff" } },
        widget("div", { style: { fontWeight: 700, marginBottom: "6px" } }, "Additional Fabrication Factory"),
        widget("div", { style: { fontSize: "12px", marginBottom: "8px" } }, `Adds 1 chip/sec | Cost: ${researchCost} research + $${cashCost}`),
        widget(
          "button",
          { style: btnStyle, disabled: !canBuy, onClick: () => actions.buyFactory(state) },
          "Buy Factory"
        )
      ),
      widget(
        "div",
        { key: "sell-chip", style: { border: "1px solid #ccc", padding: "10px", background: "#fff" } },
        widget("div", { style: { fontWeight: 700, marginBottom: "6px" } }, "DDR Chip Inventory"),
        widget("div", { style: { fontSize: "12px", marginBottom: "8px" } }, `Sell chips for $50 each`),
        widget(
          "button",
          { style: btnStyle, disabled: projects.ddrchips <= 0, onClick: () => actions.sellChip(state) },
          "Sell Chip"
        )
      ),
    ]
  );
}

function renderManagerPanel(state, btnStyle, actions) {
  if (!state.manager) return null;

  return widget(
    "div",
    {
      key: "manager-panel",
      id: "manager-panel",
      style: {
        padding: "12px",
        border: "1px solid #888",
        background: "#f7f4fb",
        marginBottom: "12px",
      },
    },
    widget(
      "div",
      {
        style: {
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "8px",
          fontFamily: "monospace",
          fontSize: "13px",
          fontWeight: 700,
        },
      },
      widget("span", null, "WORKER MANAGEMENT PANEL"),
      widget("span", null, `Workers: ${state.workers}`)
    ),
    widget(
      "div",
      { style: { display: "flex", gap: "8px", flexWrap: "wrap" } },
      widget(
        "button",
        {
          style: btnStyle,
          disabled: state.cash < 100,
          onClick: () => actions.hireWorker(state),
        },
        "Hire Worker ($100)"
      ),
      widget(
        "button",
        {
          style: btnStyle,
          disabled: state.workers <= 0,
          onClick: () => actions.fireWorker(state),
        },
        "Fire Worker (+$50)"
      ),
      state.executive
        ? widget(
            "button",
            {
              style: btnStyle,
              disabled: state.workers <= 0 || state.cash < 500,
              onClick: () => actions.promoteWorker("researcher", state),
            },
            "Promote to Researcher ($500)"
          )
        : null,
      state.executive
        ? widget(
            "button",
            {
              style: btnStyle,
              disabled: state.workers <= 0 || state.cash < 1000,
              onClick: () => actions.promoteWorker("manager", state),
            },
            "Promote to Manager ($1000)"
          )
        : null,
      widget(
        "span",
        { style: { alignSelf: "center", fontFamily: "monospace", fontSize: "12px" } },
        `Worker output: ${state.workers > 0 ? Math.max(1, Math.floor(state.workers * getMoodEfficiency(state.mood))) : 0} line(s)/sec | Workers: ${state.workers} | Researchers: ${state.researchers} | Managers: ${state.mmanagers} | Payroll: $${state.workers}/10 sec | Managers auto-cashout | Researchers auto-register`
      )
    )
  );
}

function renderSysadminPanel(state, btnStyle, actions) {
  if (!state.sysadmin) return null;

  const procCost = getHardwareCost("processor", state);
  const memCost = getHardwareCost("memory", state);
  const storCost = getHardwareCost("storage", state);

  return widget(
    "div",
    {
      key: "sysadmin-panel",
      id: "sysadmin-panel",
      style: {
        padding: "12px",
        border: "1px solid #888",
        background: "#f4f7fb",
        marginBottom: "12px",
      },
    },
    widget(
      "div",
      {
        key: "status-bar",
        style: {
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "8px",
          fontFamily: "monospace",
          fontSize: "13px",
          fontWeight: 700,
        },
      },
      widget("span", null, "RESEARCH SERVER HARDWARE PANEL"),
      widget("span", null, `Total Research: ${getTotalResearch(state)} ($10 each on cashout)`)
    ),
    widget(
      "div",
      {
        key: "game-controls",
        style: {
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          display: "grid",
          gap: "8px",
        },
      },
      widget(
        "div",
        { style: { border: "1px solid #ccc", padding: "8px", background: "#fff" } },
        widget("div", { style: { fontWeight: 600, marginBottom: "4px" } }, `Processor (Lv.${state.processor})`),
        widget("div", { style: { fontSize: "12px", marginBottom: "6px" } }, `Research speed: ${state.processor} / coding sec`),
        widget(
          "button",
          {
            style: btnStyle,
            disabled: state.isWorking || state.cash < procCost,
            onClick: () => actions.buyHardware("processor", state),
          },
          `Buy Processor ($${procCost})`
        )
      ),
      widget(
        "div",
        { style: { border: "1px solid #ccc", padding: "8px", background: "#fff" } },
        widget("div", { style: { fontWeight: 600, marginBottom: "4px" } }, `Memory (Lv.${state.memory})`),
        widget(
          "div",
          { style: { fontSize: "12px", marginBottom: "6px" } },
          `Temp research cap: ${state.tempResearch} / ${getTempCapacity(state.memory)}`
        ),
        widget(
          "button",
          {
            style: btnStyle,
            disabled: state.isWorking || state.cash < memCost,
            onClick: () => actions.buyHardware("memory", state),
          },
          `Buy Memory ($${memCost})`
        )
      ),
      widget(
        "div",
        { style: { border: "1px solid #ccc", padding: "8px", background: "#fff" } },
        widget("div", { style: { fontWeight: 600, marginBottom: "4px" } }, `Storage (Lv.${state.storage})`),
        widget(
          "div",
          { style: { fontSize: "12px", marginBottom: "6px" } },
          `Stored research cap: ${state.storedResearch} / ${getStorageCapacity(state.storage)}`
        ),
        widget(
          "button",
          {
            style: btnStyle,
            disabled: state.isWorking || state.cash < storCost,
            onClick: () => actions.buyHardware("storage", state),
          },
          `Buy Storage ($${storCost})`
        )
      )
    )
  );
}

export function renderUI(state, actions) {
  const setState = actions.setState;
  const btnStyle = {
    padding: "6px 12px",
    cursor: state.isWorking ? "not-allowed" : "pointer",
  };

  return widget(
    "div",
    {
      style: {
        maxWidth: "760px",
        margin: "24px auto",
        padding: "16px",
        border: "1px solid #aaa",
        fontFamily: "sans-serif",
      },
    },
    widget(
      "div",
      {
        style: {
          display: "flex",
          flexWrap: "wrap",
          gap: "12px",
          padding: "10px",
          border: "1px solid #ddd",
          marginBottom: "12px",
          fontFamily: "monospace",
          fontSize: "13px",
        },
      },
      widget("span", null, `Day: ${state.days}`),
      widget("span", null, `Rank: ${getRank(state)}`),
      widget("span", null, `Cash: $${state.cash}`),
      widget("span", null, `Mood: ${getMoodLabel(state.mood)} (${state.mood}/100)`),
      widget("span", null, `Mood Efficiency: ${Math.round(getMoodEfficiency(state.mood) * 100)}%`),
      widget("span", null, `Lines: ${state.lines}`),
      widget("span", null, `Softwares: ${state.softwares}`),
      widget("span", null, `Bonus: ${state.bonus}x`),
      state.sysadmin ? widget("span", null, `Research: ${getTotalResearch(state)}`) : null,
      state.manager ? widget("span", null, `Workers: ${state.workers}`) : null,
      state.executive
        ? widget("span", null, `Researchers: ${state.researchers} | Managers: ${state.mmanagers}`)
        : null
    ),
    widget(
      "div",
      {
        key: "save-load-row",
        style: {
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "8px",
          marginBottom: "12px",
        },
      },
      widget(
        "button",
        { style: btnStyle, onClick: () => actions.saveGame() },
        "Save JSON"
      ),
      widget("label", { style: { fontSize: "13px" } }, "Load JSON:"),
      widget("input", {
        type: "file",
        accept: "application/json,.json",
        style: { maxWidth: "220px" },
        onChange: async (event) => {
          const file = event.target.files?.[0];
          await actions.loadGame(file);
          event.target.value = "";
        },
      })
    ),
    state.days >= 20
      ? widget(
          "div",
          {
            key: "project-tabs",
            style: { display: "flex", gap: "6px", marginBottom: "10px" },
          },
          widget(
            "button",
            {
              style: {
                ...btnStyle,
                fontWeight: actions.getActiveTab() === "main" ? 700 : 400,
              },
              onClick: () => actions.setActiveTab("main"),
            },
            "Main"
          ),
          widget(
            "button",
            {
              style: {
                ...btnStyle,
                fontWeight: actions.getActiveTab() === "projects" ? 700 : 400,
              },
              onClick: () => actions.setActiveTab("projects"),
            },
            "Projects"
          ),
          actions.getProjectsState().microquantumcomputer
            ? widget(
                "button",
                {
                  style: {
                    ...btnStyle,
                    fontWeight: actions.getActiveTab() === "quantum" ? 700 : 400,
                  },
                  onClick: () => actions.setActiveTab("quantum"),
                },
                "Quantum"
              )
            : null,
          actions.getProjectsState().datacenter
            ? widget(
                "button",
                {
                  style: {
                    ...btnStyle,
                    fontWeight: actions.getActiveTab() === "datacenter" ? 700 : 400,
                  },
                  onClick: () => actions.setActiveTab("datacenter"),
                },
                "Datacenter"
              )
            : null,
          actions.getProjectsState().fabfactory
            ? widget(
                "button",
                {
                  style: {
                    ...btnStyle,
                    fontWeight: actions.getActiveTab() === "factory" ? 700 : 400,
                  },
                  onClick: () => actions.setActiveTab("factory"),
                },
                "Factory"
              )
            : null
        )
      : null,
    actions.getActiveTab() === "projects"
      ? renderProjectsPanel(state, btnStyle, actions)
      : actions.getActiveTab() === "quantum"
        ? renderQuantumUpgradePanel(state, btnStyle, actions)
        : actions.getActiveTab() === "datacenter"
          ? renderDatacenterUpgradePanel(state, btnStyle, actions)
          : actions.getActiveTab() === "factory"
            ? renderFactoryUpgradePanel(state, btnStyle, actions)
            : widget(
                "div",
                { key: "main-panels" },
                renderSysadminPanel(state, btnStyle, actions),
                renderManagerPanel(state, btnStyle, actions)
              ),
    actions.getActiveTab() === "main"
      ? widget(
          "div",
          {
            key: "main-controls",
            style: {
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "8px",
              marginBottom: "12px",
            },
          },
      widget("label", { htmlFor: "sec-input", style: { fontSize: "13px" } }, "Seconds:"),
      widget("input", {
        id: "sec-input",
        type: "number",
        min: "1",
        value: state.secondsInput,
        disabled: state.isWorking,
        style: { width: "64px", padding: "5px" },
        onInput: (e) => setState((prev) => ({ ...prev, secondsInput: e.target.value })),
      }),
      widget(
        "button",
        {
          style: btnStyle,
          disabled: state.isWorking,
          onClick: () => actions.runMake(state.secondsInput, state),
        },
        state.isWorking ? "Working..." : "make"
      ),
      widget(
        "button",
        { style: btnStyle, disabled: state.isWorking, onClick: () => actions.runRegister(state) },
        "register"
      ),
      widget(
        "button",
        { style: btnStyle, disabled: state.isWorking, onClick: () => actions.runStats(state) },
        "stats"
      ),
      widget(
        "button",
        { style: btnStyle, disabled: state.isWorking, onClick: () => actions.runCashout(state) },
        "cashout"
      ),
      widget(
        "button",
        { style: btnStyle, disabled: state.isWorking, onClick: () => actions.runEndDay(state) },
        "endday"
      ),
      widget(
        "button",
        { style: btnStyle, disabled: state.isWorking, onClick: () => actions.handleCommand("exit", state) },
        "exit"
      )
    )
      : null,
    widget("div", { key: "terminal-slot", id: "terminal-slot", style: { marginBottom: "10px" } }),
    widget(
      "div",
      { key: "command-row", style: { display: "flex", gap: "8px", alignItems: "center" } },
      widget("span", { style: { fontFamily: "monospace", fontWeight: 600 } }, ">"),
      widget("input", {
        type: "text",
        value: state.commandText,
        placeholder: state.confirmExit
          ? "Type Y to exit or N to continue..."
          : "Type command (make, register, stats, cashout, endday, exit)",
        style: {
          flex: 1,
          padding: "6px 8px",
          fontFamily: "monospace",
          fontSize: "13px",
        },
        onInput: (e) => setState((prev) => ({ ...prev, commandText: e.target.value })),
        onKeyDown: (e) => {
          if (e.key === "Enter") actions.handleCommand(e.target.value, state);
        },
      }),
      widget(
        "button",
        {
          style: { padding: "6px 12px", cursor: "pointer" },
          onClick: () => actions.handleCommand(state.commandText, state),
        },
        "Run"
      )
    )
  );
}
