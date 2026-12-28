import { describe, expect, it } from "vitest";
import {
  createDemoAgencyOperationsState,
  createEmployee,
  createOnboardingFromTemplate,
  createOpTask,
  generateRecurringDeliverablesCycle,
  getEmployeeWorkload,
  getOnboardingProgress,
  getProjectMetrics,
  incrementDeliverableProgress,
  logTaskTimeEntry,
  moveOpTaskStatus,
  OP_TASK_STATUSES,
  setOnboardingStepStatus,
} from "@/lib/agency-os/operations/store";

describe("Agency OS — Etapa 3 (Operacional & Pessoas)", () => {
  it("cria onboarding por serviço sem duplicar e calcula percentual de conclusão", () => {
    let state = createDemoAgencyOperationsState();
    const res1 = createOnboardingFromTemplate(state, {
      clientName: "Odonto Sorriso",
      contractNumber: "CTR-2026-010",
      serviceTemplate: "Gestão de Redes Sociais",
      ownerName: "Camila Duarte",
    });
    expect(res1.duplicate).toBeUndefined();
    state = res1.state;

    const res2 = createOnboardingFromTemplate(state, {
      clientName: "Odonto Sorriso",
      contractNumber: "CTR-2026-010",
      serviceTemplate: "Gestão de Redes Sociais",
      ownerName: "Camila Duarte",
    });
    expect(res2.duplicate).toBe(true);

    const ob = state.onboardings[0]!;
    expect(getOnboardingProgress(ob)).toBe(0);
    state = setOnboardingStepStatus(state, ob.id, ob.steps[0]!.id, "concluida");
    expect(getOnboardingProgress(state.onboardings[0]!)).toBe(20);
  });

  it("executa fluxo de 8 estágios com retrabalho, apontamento de horas e sobrecarga de equipe", () => {
    let state = createDemoAgencyOperationsState();
    expect(OP_TASK_STATUSES).toHaveLength(8);

    const emp = state.employees[0]!;
    state = createOpTask(state, {
      projectId: state.projects[0]!.id,
      title: "Revisar arquitetura de automações",
      description: "Sprint técnica",
      assigneeName: emp.name,
      department: "Operacional",
      priority: "alta",
      complexity: "alta",
      startDate: "2026-12-27",
      dueDate: "2027-01-04",
      estimatedHours: 38,
    });
    const newTask = state.tasks[0]!;
    state = moveOpTaskStatus(state, newTask.id, "ajustes");
    expect(state.tasks.find((t) => t.id === newTask.id)?.reworkCount).toBe(1);

    const logged = logTaskTimeEntry(state, {
      taskId: newTask.id,
      employeeName: emp.name,
      hours: 5,
      workDate: "2026-12-27",
      notes: "Implementação e validação",
    });
    expect(logged.error).toBeUndefined();
    state = logged.state;

    const projMetrics = getProjectMetrics(state.projects[0]!, state.tasks, state.timeEntries);
    expect(projMetrics.loggedHours).toBeGreaterThanOrEqual(5);

    const workload = getEmployeeWorkload(emp, state.tasks, state.timeEntries);
    expect(workload.overloaded).toBe(true);
    expect(workload.directCostLoggedBrl).toBeGreaterThan(0);
  });

  it("gera entregas recorrentes por competência de forma idempotente e cadastra colaboradores", () => {
    let state = createDemoAgencyOperationsState();
    const cyc1 = generateRecurringDeliverablesCycle(state, {
      clientName: "Clínica Vida Plena",
      contractNumber: "CTR-2026-001",
      competence: "2027-01",
      items: [
        { itemLabel: "Posts Instagram", contractedQty: 12 },
        { itemLabel: "Vídeos Curtos", contractedQty: 4 },
      ],
    });
    expect(cyc1.createdCount).toBe(2);
    expect(cyc1.skippedDuplicates).toBe(0);
    state = cyc1.state;

    const cyc2 = generateRecurringDeliverablesCycle(state, {
      clientName: "Clínica Vida Plena",
      contractNumber: "CTR-2026-001",
      competence: "2027-01",
      items: [
        { itemLabel: "Posts Instagram", contractedQty: 12 },
        { itemLabel: "Vídeos Curtos", contractedQty: 4 },
      ],
    });
    expect(cyc2.createdCount).toBe(0);
    expect(cyc2.skippedDuplicates).toBe(2);

    const firstDel = state.deliverables[0]!;
    state = incrementDeliverableProgress(state, firstDel.id, "approved");
    expect(state.deliverables.find((d) => d.id === firstDel.id)?.approvedQty).toBe(1);

    state = createEmployee(state, {
      name: "Beatriz Nogueira",
      roleTitle: "Designer Sênior",
      department: "Marketing",
      employmentType: "PJ",
      hiredAt: "2026-12-27",
      weeklyCapacityHours: 40,
      monthlyCostBrl: 7000,
      hourlyCostBrl: 48,
      managerName: "Camila Duarte",
      assignedClients: ["Clínica Vida Plena"],
    });
    expect(state.employees.some((e) => e.name === "Beatriz Nogueira")).toBe(true);
  });
});
