// ============================================
// BPMN XML Generator and Renderer using bpmn-visualization
// ============================================

function generateBpmnXml() {
  const LANE_HEIGHT = 160;
  const LOOP_ZONE_BOTTOM = 100;
  const LOOP_ZONE_TOP = 60;
  const LANE_Y = { aufsicht: LOOP_ZONE_TOP, office: LOOP_ZONE_TOP + LANE_HEIGHT, student: LOOP_ZONE_TOP + LANE_HEIGHT * 2 };
  const TASK_W = 120;
  const TASK_H = 60;
  const GW_SIZE = 40;
  const EVENT_SIZE = 32;
  const X_SPACING = 165;
  const X_START = 100;
  const POOL_Y = 30;
  const POOL_HEIGHT = LOOP_ZONE_TOP + LANE_HEIGHT * 3 + LOOP_ZONE_BOTTOM;

  const processSteps = PROCESS_STEPS.filter(s => !s.isPhaseTransition && s.type !== 'finish');

  function hasSplitGw(step) {
    return step.loopTarget != null || step.consequence != null;
  }

  let xPos = X_START;
  const elements = [];
  const flows = [];
  const diShapes = [];
  const diEdges = [];
  const posMap = {};
  const consequenceEvents = [];
  const loopFlows = [];

  function laneCenterY(lane) {
    return POOL_Y + LANE_Y[lane] + LANE_HEIGHT / 2;
  }

  function regPos(id, x, y, w, h) {
    posMap[id] = { x, y, w, h, cx: x + w / 2, cy: y + h / 2 };
  }

  const startId = 'startEvent_1';
  const startX = xPos;
  const startLane = 'office';
  const startCY = laneCenterY(startLane);
  elements.push(`<bpmn:startEvent id="${startId}" name="Start">`);
  elements.push(`  <bpmn:outgoing>flow_start</bpmn:outgoing>`);
  elements.push(`</bpmn:startEvent>`);
  const startShapeX = startX - EVENT_SIZE / 2;
  const startShapeY = startCY - EVENT_SIZE / 2;
  diShapes.push(makeShape(startId, startShapeX, startShapeY, EVENT_SIZE, EVENT_SIZE));
  regPos(startId, startShapeX, startShapeY, EVENT_SIZE, EVENT_SIZE);

  xPos += X_SPACING;

  let prevFlowId = 'flow_start';

  processSteps.forEach((step, idx) => {
    const taskId = 'task_' + step.id;
    const cx = xPos;
    const cy = laneCenterY(step.lane || 'aufsicht');
    const hasGw = hasSplitGw(step);

    const taskShapeX = cx - TASK_W / 2;
    const taskShapeY = cy - TASK_H / 2;

    if (hasGw) {
      const gwId = 'gw_' + step.id;
      const flowToGw = 'flow_' + step.id + '_to_gw';
      const flowOk = 'flow_' + step.id + '_ok';
      const flowBad = 'flow_' + step.id + '_bad';

      elements.push(`<bpmn:task id="${taskId}" name="${escXml(step.title)}">`);
      elements.push(`  <bpmn:incoming>${prevFlowId}</bpmn:incoming>`);
      elements.push(`  <bpmn:outgoing>${flowToGw}</bpmn:outgoing>`);
      elements.push(`</bpmn:task>`);
      diShapes.push(makeShape(taskId, taskShapeX, taskShapeY, TASK_W, TASK_H));
      regPos(taskId, taskShapeX, taskShapeY, TASK_W, TASK_H);

      const gwX = cx + TASK_W / 2 + 55;
      const gwCY = cy;
      const gwShapeX = gwX - GW_SIZE / 2;
      const gwShapeY = gwCY - GW_SIZE / 2;

      elements.push(`<bpmn:exclusiveGateway id="${gwId}" name="${getGatewayLabel(step)}" gatewayDirection="Diverging">`);
      elements.push(`  <bpmn:incoming>${flowToGw}</bpmn:incoming>`);
      elements.push(`  <bpmn:outgoing>${flowOk}</bpmn:outgoing>`);
      elements.push(`  <bpmn:outgoing>${flowBad}</bpmn:outgoing>`);
      elements.push(`</bpmn:exclusiveGateway>`);
      diShapes.push(makeShape(gwId, gwShapeX, gwShapeY, GW_SIZE, GW_SIZE));
      regPos(gwId, gwShapeX, gwShapeY, GW_SIZE, GW_SIZE);

      flows.push(`<bpmn:sequenceFlow id="${flowToGw}" sourceRef="${taskId}" targetRef="${gwId}" />`);
      diEdges.push(makeStraightEdge(flowToGw, taskShapeX + TASK_W, cy, gwShapeX, gwCY));

      if (step.consequence) {
        consequenceEvents.push({
          flowId: flowBad,
          sourceId: gwId,
          stepId: step.id,
          stepIndex: idx,
          penalty: step.consequence.timePenalty || 0
        });
      } else if (step.loopTarget) {
        loopFlows.push({
          id: flowBad,
          sourceId: gwId,
          targetStepId: step.loopTarget,
          label: '✗'
        });
      }

      prevFlowId = flowOk;
      xPos = gwX + GW_SIZE / 2 + 75;
    } else {
      const nextFlowId = 'flow_' + step.id + '_next';

      elements.push(`<bpmn:task id="${taskId}" name="${escXml(step.title)}">`);
      elements.push(`  <bpmn:incoming>${prevFlowId}</bpmn:incoming>`);
      elements.push(`  <bpmn:outgoing>${nextFlowId}</bpmn:outgoing>`);
      elements.push(`</bpmn:task>`);
      diShapes.push(makeShape(taskId, taskShapeX, taskShapeY, TASK_W, TASK_H));
      regPos(taskId, taskShapeX, taskShapeY, TASK_W, TASK_H);

      prevFlowId = nextFlowId;
      xPos += X_SPACING;
    }
  });

  const endId = 'endEvent_1';
  const endLane = 'office';
  const endCY = laneCenterY(endLane);
  const endX = xPos;
  const endShapeX = endX - EVENT_SIZE / 2;
  const endShapeY = endCY - EVENT_SIZE / 2;

  elements.push(`<bpmn:endEvent id="${endId}" name="Ende">`);
  elements.push(`  <bpmn:incoming>${prevFlowId}</bpmn:incoming>`);
  elements.push(`</bpmn:endEvent>`);
  diShapes.push(makeShape(endId, endShapeX, endShapeY, EVENT_SIZE, EVENT_SIZE));
  regPos(endId, endShapeX, endShapeY, EVENT_SIZE, EVENT_SIZE);

  let seqFlows = [];
  const firstTask = 'task_' + processSteps[0].id;
  seqFlows.push({ id: 'flow_start', source: startId, target: firstTask });

  for (let i = 0; i < processSteps.length; i++) {
    const step = processSteps[i];
    const hasGw = hasSplitGw(step);
    const nextStep = processSteps[i + 1];
    const nextTarget = nextStep ? 'task_' + nextStep.id : endId;

    if (hasGw) {
      seqFlows.push({ id: 'flow_' + step.id + '_ok', source: 'gw_' + step.id, target: nextTarget, label: '✓' });
    } else {
      seqFlows.push({ id: 'flow_' + step.id + '_next', source: 'task_' + step.id, target: nextTarget });
    }
  }

  seqFlows.forEach(f => {
    const labelAttr = f.label ? ` name="${escXml(f.label)}"` : '';
    flows.push(`<bpmn:sequenceFlow id="${f.id}" sourceRef="${f.source}" targetRef="${f.target}"${labelAttr} />`);
  });

  seqFlows.forEach(f => {
    const src = posMap[f.source];
    const tgt = posMap[f.target];
    if (src && tgt) {
      const x1 = src.x + src.w;
      const y1 = src.cy;
      const x2 = tgt.x;
      const y2 = tgt.cy;
      if (Math.abs(y1 - y2) < 5) {
        diEdges.push(makeStraightEdge(f.id, x1, y1, x2, y2));
      } else {
        const mx = (x1 + x2) / 2;
        diEdges.push(makeBendEdge(f.id, x1, y1, mx, y1, mx, y2, x2, y2));
      }
    }
  });

  consequenceEvents.forEach((ce, idx) => {
    const evtId = 'consequence_' + ce.stepId;
    const flowResumeId = 'flow_' + ce.stepId + '_resume';
    const src = posMap[ce.sourceId];
    if (!src) return;

    const nextStep = processSteps[ce.stepIndex + 1];
    const nextTargetId = nextStep ? 'task_' + nextStep.id : endId;

    const goDown = (idx % 2 === 0);
    const evtX = src.cx - EVENT_SIZE / 2;
    const evtY = goDown ? src.y + src.h + 20 : src.y - EVENT_SIZE - 20;

    elements.push(`<bpmn:intermediateCatchEvent id="${evtId}" name="+${ce.penalty}min">`);
    elements.push(`  <bpmn:incoming>${ce.flowId}</bpmn:incoming>`);
    elements.push(`  <bpmn:outgoing>${flowResumeId}</bpmn:outgoing>`);
    elements.push(`  <bpmn:timerEventDefinition id="timer_${ce.stepId}" />`);
    elements.push(`</bpmn:intermediateCatchEvent>`);
    diShapes.push(makeShape(evtId, evtX, evtY, EVENT_SIZE, EVENT_SIZE));
    regPos(evtId, evtX, evtY, EVENT_SIZE, EVENT_SIZE);

    const labelAttr = ' name="✗"';
    flows.push(`<bpmn:sequenceFlow id="${ce.flowId}" sourceRef="${ce.sourceId}" targetRef="${evtId}"${labelAttr} />`);
    const fromY = goDown ? src.y + src.h : src.y;
    const toY = goDown ? evtY : evtY + EVENT_SIZE;
    diEdges.push(makeStraightEdge(ce.flowId, src.cx, fromY, src.cx, toY));

    flows.push(`<bpmn:sequenceFlow id="${flowResumeId}" sourceRef="${evtId}" targetRef="${nextTargetId}" />`);
    const tgt = posMap[nextTargetId];
    if (tgt) {
      const ex = evtX + EVENT_SIZE;
      const ey = evtY + EVENT_SIZE / 2;
      const tx = tgt.x;
      const ty = tgt.cy;
      const bendX = (ex + tx) / 2;
      diEdges.push(makeBendEdge(flowResumeId, ex, ey, bendX, ey, bendX, ty, tx, ty));
    }
  });

  const routeZoneBottom = POOL_Y + LANE_Y['student'] + LANE_HEIGHT + 15;
  const routeZoneTop = POOL_Y + 5;
  const bottomStagger = LOOP_ZONE_BOTTOM / (loopFlows.length + 1);
  const topStagger = LOOP_ZONE_TOP / (loopFlows.length + 1);

  let bottomIdx = 0;
  let topIdx = 0;

  loopFlows.forEach((lf, idx) => {
    const targetTaskId = 'task_' + lf.targetStepId;
    const labelAttr = lf.label ? ` name="${escXml(lf.label)}"` : '';
    flows.push(`<bpmn:sequenceFlow id="${lf.id}" sourceRef="${lf.sourceId}" targetRef="${targetTaskId}"${labelAttr} />`);

    const src = posMap[lf.sourceId];
    const tgt = posMap[targetTaskId];
    if (src && tgt) {
      if (lf.targetStepId === processSteps.find(s => s.id.includes(lf.sourceId.replace('gw_', '')))?.id) {
        const srcX = src.cx;
        const srcY = src.y;
        const tgtX = tgt.cx;
        const tgtY = tgt.y;
        const bendY = Math.min(srcY, tgtY) - 35;
        diEdges.push(makeBendEdge(lf.id, srcX, srcY, srcX, bendY, tgtX, bendY, tgtX, tgtY));
      } else {
        const goDown = (idx % 2 === 0);
        if (goDown) {
          bottomIdx++;
          const srcX = src.cx;
          const srcY = src.y + src.h;
          const tgtX = tgt.cx;
          const tgtY = tgt.y + tgt.h;
          const routeY = routeZoneBottom + bottomStagger * bottomIdx;
          diEdges.push(makeBendEdge(lf.id, srcX, srcY, srcX, routeY, tgtX, routeY, tgtX, tgtY));
        } else {
          topIdx++;
          const srcX = src.cx;
          const srcY = src.y;
          const tgtX = tgt.cx;
          const tgtY = tgt.y;
          const routeY = routeZoneTop - topStagger * topIdx;
          diEdges.push(makeBendEdge(lf.id, srcX, srcY, srcX, routeY, tgtX, routeY, tgtX, tgtY));
        }
      }
    }
  });

  const totalWidth = xPos + 100;

  function laneRefs(laneName) {
    let refs = [];
    processSteps.filter(s => (s.lane || 'aufsicht') === laneName).forEach(s => {
      refs.push(`<bpmn:flowNodeRef>task_${s.id}</bpmn:flowNodeRef>`);
      if (hasSplitGw(s)) refs.push(`<bpmn:flowNodeRef>gw_${s.id}</bpmn:flowNodeRef>`);
    });
    consequenceEvents.forEach(ce => {
      const step = processSteps.find(s => s.id === ce.stepId);
      if (step && (step.lane || 'aufsicht') === laneName) {
        refs.push(`<bpmn:flowNodeRef>consequence_${ce.stepId}</bpmn:flowNodeRef>`);
      }
    });
    return refs.join('\n      ');
  }

  const laneXml = `
<bpmn:collaboration id="collaboration_1">
  <bpmn:participant id="participant_1" name="Prüfungsdurchführung" processRef="process_1" />
</bpmn:collaboration>
<bpmn:process id="process_1" isExecutable="false">
  <bpmn:laneSet id="laneSet_1">
    <bpmn:lane id="lane_aufsicht" name="👨🏫 Aufsicht">
      ${laneRefs('aufsicht')}
    </bpmn:lane>
    <bpmn:lane id="lane_office" name="🏢 Prüfungsoffice">
      <bpmn:flowNodeRef>${startId}</bpmn:flowNodeRef>
      <bpmn:flowNodeRef>${endId}</bpmn:flowNodeRef>
      ${laneRefs('office')}
    </bpmn:lane>
    <bpmn:lane id="lane_student" name="🎓 Studierende">
      ${laneRefs('student')}
    </bpmn:lane>
  </bpmn:laneSet>
  ${elements.join('\n  ')}
  ${flows.join('\n  ')}
</bpmn:process>`;

  const diXml = `
<bpmndi:BPMNDiagram id="BPMNDiagram_1">
  <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="collaboration_1">
    <bpmndi:BPMNShape id="participant_1_di" bpmnElement="participant_1" isHorizontal="true">
      <dc:Bounds x="20" y="${POOL_Y}" width="${totalWidth}" height="${POOL_HEIGHT}" />
    </bpmndi:BPMNShape>
    <bpmndi:BPMNShape id="lane_aufsicht_di" bpmnElement="lane_aufsicht" isHorizontal="true">
      <dc:Bounds x="50" y="${POOL_Y}" width="${totalWidth - 30}" height="${LOOP_ZONE_TOP + LANE_HEIGHT}" />
    </bpmndi:BPMNShape>
    <bpmndi:BPMNShape id="lane_office_di" bpmnElement="lane_office" isHorizontal="true">
      <dc:Bounds x="50" y="${POOL_Y + LOOP_ZONE_TOP + LANE_HEIGHT}" width="${totalWidth - 30}" height="${LANE_HEIGHT}" />
    </bpmndi:BPMNShape>
    <bpmndi:BPMNShape id="lane_student_di" bpmnElement="lane_student" isHorizontal="true">
      <dc:Bounds x="50" y="${POOL_Y + LOOP_ZONE_TOP + LANE_HEIGHT * 2}" width="${totalWidth - 30}" height="${LANE_HEIGHT + LOOP_ZONE_BOTTOM}" />
    </bpmndi:BPMNShape>
    ${diShapes.join('\n    ')}
    ${diEdges.join('\n    ')}
  </bpmndi:BPMNPlane>
</bpmndi:BPMNDiagram>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"
              xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
              xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"
              xmlns:di="http://www.omg.org/spec/DD/20100524/DI"
              id="Definitions_1"
              targetNamespace="http://bpmn.io/schema/bpmn">
${laneXml}
${diXml}
</bpmn:definitions>`;
}

function escXml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function makeShape(id, x, y, w, h) {
  return `<bpmndi:BPMNShape id="${id}_di" bpmnElement="${id}">
      <dc:Bounds x="${x}" y="${y}" width="${w}" height="${h}" />
    </bpmndi:BPMNShape>`;
}

function makeStraightEdge(id, x1, y1, x2, y2) {
  return `<bpmndi:BPMNEdge id="${id}_di" bpmnElement="${id}">
      <di:waypoint x="${x1}" y="${y1}" />
      <di:waypoint x="${x2}" y="${y2}" />
    </bpmndi:BPMNEdge>`;
}

function makeBendEdge(id, x1, y1, x2, y2, x3, y3, x4, y4) {
  return `<bpmndi:BPMNEdge id="${id}_di" bpmnElement="${id}">
      <di:waypoint x="${x1}" y="${y1}" />
      <di:waypoint x="${x2}" y="${y2}" />
      <di:waypoint x="${x3}" y="${y3}" />
      <di:waypoint x="${x4}" y="${y4}" />
    </bpmndi:BPMNEdge>`;
}

function getGatewayLabel(step) {
  const typeLabels = { recall: 'Erinnerung?', knowledge: 'Richtig?', conditional_knowledge: 'Richtig?', dynamic_recall: 'Anzahl korrekt?', decision: 'Wahl' };
  return typeLabels[step.type] || '?';
}

const bpmnInstances = {};

function initBpmn(containerId) {
  const bpmnXml = generateBpmnXml();
  try {
    const bpmnViz = new bpmnvisu.BpmnVisualization({
      container: containerId,
      navigation: { enabled: true }
    });
    bpmnViz.load(bpmnXml, { fit: { type: bpmnvisu.FitType.Horizontal, margin: 30 } });
    bpmnInstances[containerId] = bpmnViz;
    styleDiagram(bpmnViz);
    return bpmnViz;
  } catch (e) {
    console.error('BPMN load error:', e);
    const container = document.getElementById(containerId);
    if (container) container.innerHTML = `<div style="padding:40px;color:red;">Error loading BPMN</div>`;
    return null;
  }
}

function styleDiagram(bpmnViz) {
  if (!bpmnViz) return;
  const reg = bpmnViz.bpmnElementsRegistry;
  const processSteps = PROCESS_STEPS.filter(s => !s.isPhaseTransition && s.type !== 'finish');

  const laneColors = {
    aufsicht: { stroke: '#6366f1', fill: 'rgba(99, 102, 241, 0.08)', font: '#4338ca' },
    office: { stroke: '#10b981', fill: 'rgba(16, 185, 129, 0.08)', font: '#047857' },
    student: { stroke: '#ec4899', fill: 'rgba(236, 72, 153, 0.08)', font: '#be185d' }
  };

  processSteps.forEach(step => {
    const lane = step.lane || 'aufsicht';
    const c = laneColors[lane] || laneColors.aufsicht;
    const hasGw = step.loopTarget != null || step.consequence != null;

    try { reg.updateStyle('task_' + step.id, { stroke: { color: c.stroke, width: 2 }, fill: { color: c.fill }, font: { color: c.font, size: 11 } }); } catch (e) { }

    if (hasGw) {
      try { reg.updateStyle('gw_' + step.id, { stroke: { color: '#f59e0b', width: 2 }, fill: { color: 'rgba(245, 158, 11, 0.1)' }, font: { color: '#92400e', size: 10 } }); } catch (e) { }
      try { reg.updateStyle('flow_' + step.id + '_to_gw', { stroke: { color: c.stroke, width: 1.5 }, font: { color: c.stroke } }); } catch (e) { }
      try { reg.updateStyle('flow_' + step.id + '_ok', { stroke: { color: '#10b981', width: 1.5 }, font: { color: '#059669', size: 11 } }); } catch (e) { }
      try { reg.updateStyle('flow_' + step.id + '_bad', { stroke: { color: '#ef4444', width: 1.5 }, font: { color: '#dc2626', size: 11 } }); } catch (e) { }

      if (step.consequence) {
        try { reg.updateStyle('consequence_' + step.id, { stroke: { color: '#ef4444', width: 2 }, fill: { color: 'rgba(239, 68, 68, 0.12)' }, font: { color: '#dc2626', size: 9 } }); } catch (e) { }
        try { reg.updateStyle('flow_' + step.id + '_resume', { stroke: { color: '#f59e0b', width: 1.3 }, font: { color: '#92400e' } }); } catch (e) { }
      }
    } else {
      try { reg.updateStyle('flow_' + step.id + '_next', { stroke: { color: '#94a3b8', width: 1.3 }, font: { color: '#64748b' } }); } catch (e) { }
    }
  });

  try { reg.updateStyle('startEvent_1', { stroke: { color: '#10b981', width: 2.5 }, fill: { color: 'rgba(16, 185, 129, 0.15)' }, font: { color: '#059669', size: 11 } }); } catch (e) { }
  try { reg.updateStyle('endEvent_1', { stroke: { color: '#ef4444', width: 3 }, fill: { color: 'rgba(239, 68, 68, 0.12)' }, font: { color: '#dc2626', size: 11 } }); } catch (e) { }
  try { reg.updateStyle('flow_start', { stroke: { color: '#10b981', width: 1.5 } }); } catch (e) { }
}

function resetAllStyles(bpmnViz) {
  if (!bpmnViz) return;
  const reg = bpmnViz.bpmnElementsRegistry;
  PROCESS_STEPS.filter(s => !s.isPhaseTransition && s.type !== 'finish').forEach(step => {
    try { reg.resetStyle('task_' + step.id); } catch (e) { }
    if (step.loopTarget != null || step.consequence != null) {
      try { reg.resetStyle('gw_' + step.id); } catch (e) { }
      try { reg.resetStyle('flow_' + step.id + '_bad'); } catch (e) { }
      try { reg.resetStyle('flow_' + step.id + '_ok'); } catch (e) { }
      try { reg.resetStyle('flow_' + step.id + '_to_gw'); } catch (e) { }
      try { reg.resetStyle('consequence_' + step.id); } catch (e) { }
      try { reg.resetStyle('flow_' + step.id + '_resume'); } catch (e) { }
    }
    try { reg.resetStyle('flow_' + step.id + '_next'); } catch (e) { }
  });
  try { reg.resetStyle('startEvent_1'); } catch (e) { }
  try { reg.resetStyle('endEvent_1'); } catch (e) { }
  try { reg.resetStyle('flow_start'); } catch (e) { }
}

function clearAllOverlays(bpmnViz) {
  if (!bpmnViz) return;
  const reg = bpmnViz.bpmnElementsRegistry;
  PROCESS_STEPS.filter(s => !s.isPhaseTransition && s.type !== 'finish').forEach(step => {
    try { reg.removeAllOverlays('task_' + step.id); } catch (e) { }
    if (step.loopTarget != null || step.consequence != null) {
      try { reg.removeAllOverlays('gw_' + step.id); } catch (e) { }
      try { reg.removeAllOverlays('consequence_' + step.id); } catch (e) { }
    }
  });
  try { reg.removeAllOverlays('startEvent_1'); } catch (e) { }
  try { reg.removeAllOverlays('endEvent_1'); } catch (e) { }
}

function highlightMyPath(bpmnViz, lastResult) {
  if (!bpmnViz || !lastResult) return;
  const reg = bpmnViz.bpmnElementsRegistry;

  const visitedSteps = lastResult.visitedSteps || [];
  const loops = lastResult.loops || [];

  const boldStyle = { stroke: { color: '#6366f1', width: 4 }, font: { color: '#1e1b4b', size: 13 }, fill: { color: 'rgba(99, 102, 241, 0.12)' } };
  const boldFlowStyle = { stroke: { color: '#6366f1', width: 4 }, font: { color: '#6366f1' } };
  const loopStyle = { stroke: { color: '#ef4444', width: 3 }, font: { color: '#ef4444' } };

  visitedSteps.forEach(stepId => {
    try { reg.updateStyle('task_' + stepId, boldStyle); } catch (e) { }
  });

  visitedSteps.forEach(stepId => {
    const step = PROCESS_STEPS.find(s => s.id === stepId);
    if (!step) return;
    const hasGw = step.loopTarget != null || step.consequence != null;
    if (hasGw) {
      try { reg.updateStyle('flow_' + stepId + '_to_gw', boldFlowStyle); } catch (e) { }
      try { reg.updateStyle('gw_' + stepId, boldStyle); } catch (e) { }
      try { reg.updateStyle('flow_' + stepId + '_ok', boldFlowStyle); } catch (e) { }
    } else if (!step.isPhaseTransition && step.type !== 'finish') {
      try { reg.updateStyle('flow_' + stepId + '_next', boldFlowStyle); } catch (e) { }
    }
  });

  loops.forEach(loop => {
    try { reg.updateStyle('flow_' + loop.from + '_bad', loopStyle); } catch (e) { }
    try { reg.updateStyle('consequence_' + loop.from, loopStyle); } catch (e) { }
  });

  try { reg.updateStyle('startEvent_1', boldStyle); } catch (e) { }
  try { reg.updateStyle('flow_start', boldFlowStyle); } catch (e) { }
  try { reg.updateStyle('endEvent_1', boldStyle); } catch (e) { }
}

function showProcessMining(bpmnViz, heatmap) {
  if (!bpmnViz || !heatmap) return;
  const reg = bpmnViz.bpmnElementsRegistry;
  const total = heatmap.totalPlayers;
  if (total === 0) return;

  const maxFreq = Math.max(...Object.values(heatmap.stepFrequency).filter(v => v > 0), 1);
  const maxLoop = Math.max(...Object.values(heatmap.loopFrequency).filter(v => v > 0), 1);

  PROCESS_STEPS.filter(s => !s.isPhaseTransition && s.type !== 'finish').forEach(step => {
    const freq = heatmap.stepFrequency[step.id] || 0;
    const errors = heatmap.stepErrors[step.id] || 0;
    const loops = heatmap.loopFrequency[step.id] || 0;
    const intensity = freq / maxFreq;

    const fillOpacity = 0.08 + intensity * 0.15;
    const r = Math.round(99 + (236 - 99) * intensity);
    const g = Math.round(102 + (72 - 102) * intensity);
    const b = Math.round(241 + (153 - 241) * intensity);

    try {
      reg.updateStyle('task_' + step.id, {
        stroke: { color: `rgb(${r},${g},${b})`, width: 2 + intensity * 3 }, fill: { color: `rgba(${r},${g},${b},${fillOpacity})` }
      });
    } catch (e) { }

    if (freq > 0) {
      try {
        reg.addOverlays('task_' + step.id, { position: 'top-right', label: `${freq}×`, style: { fill: { color: intensity > 0.5 ? '#6366f1' : '#64748b' }, font: { color: '#ffffff', size: 11 }, stroke: { color: 'transparent' } } });
      } catch (e) { }
    }
    if (errors > 0) {
      try {
        reg.addOverlays('task_' + step.id, { position: 'bottom-right', label: `❌${errors}`, style: { fill: { color: '#ef4444' }, font: { color: '#ffffff', size: 10 }, stroke: { color: 'transparent' } } });
      } catch (e) { }
    }
    if (loops > 0 && (step.loopTarget != null || step.consequence != null)) {
      const loopIntensity = loops / maxLoop;
      try {
        reg.updateStyle('flow_' + step.id + '_bad', { stroke: { color: `rgba(239, 68, 68, ${0.4 + loopIntensity * 0.6})`, width: 2 + loopIntensity * 3 } });
      } catch (e) { }
      try {
        reg.addOverlays('gw_' + step.id, { position: 'bottom-center', label: `🔄${loops}`, style: { fill: { color: '#f59e0b' }, font: { color: '#ffffff', size: 10 }, stroke: { color: 'transparent' } } });
      } catch (e) { }
    }
  });
}

function setInGameProcessView(viewType) {
  const btnMypath = document.getElementById('toggle-ingame-mypath');
  const btnMining = document.getElementById('toggle-ingame-mining');
  const btnDiagram = document.getElementById('toggle-ingame-diagram');
  if (btnMypath) btnMypath.classList.toggle('active', viewType === 'mypath');
  if (btnMining) btnMining.classList.toggle('active', viewType === 'mining');
  if (btnDiagram) btnDiagram.classList.toggle('active', viewType === 'diagram');

  const containerId = 'ingame-bpmn-canvas';
  let bpmnViz = bpmnInstances[containerId];
  if (!bpmnViz) bpmnViz = initBpmn(containerId);
  if (!bpmnViz) return;

  clearAllOverlays(bpmnViz);
  resetAllStyles(bpmnViz);
  styleDiagram(bpmnViz);

  if (viewType === 'mining') {
    if (typeof computeHeatmapData === 'function') {
      const heatmap = computeHeatmapData();
      if (heatmap) showProcessMining(bpmnViz, heatmap);
    }
  } else if (viewType === 'mypath') {
    if (typeof gameState !== 'undefined' && gameState.visitedSteps && gameState.visitedSteps.size > 0) {
      // Highlight active path during game
      const visitedArray = Array.from(gameState.visitedSteps);
      highlightMyPath(bpmnViz, {
        visitedSteps: visitedArray,
        loops: gameState.loops || []
      });
      // Optionally try to center on diagram
      try {
        if (bpmnViz.navigation) bpmnViz.navigation.fit({ type: bpmnvisu.FitType.None });

        setTimeout(() => {
          const activeTask = visitedArray[visitedArray.length - 1];
          const el = document.querySelector(`[data-bpmn-id="task_${activeTask}"]`);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
          }
        }, 150);
      } catch (e) { }
    } else if (typeof loadLocalResults === 'function') {
      // Fallback to previous game result
      const results = loadLocalResults();
      if (results.length > 0) highlightMyPath(bpmnViz, results[results.length - 1]);
    }
  }
}
