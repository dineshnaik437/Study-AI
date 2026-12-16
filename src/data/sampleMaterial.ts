import type { StudyMaterial } from '../types/study';

export function buildSampleMaterial(ownerId: string): StudyMaterial {
  const extractedText = `Operating Systems: CPU Scheduling and Deadlock Management

1. Process States and Context Switching
A process in execution transitions across five primary states: New, Ready, Running, Waiting (Blocked), and Terminated. The Process Control Block (PCB) stores the process state, program counter, CPU registers, scheduling priority, memory-management limits, and open I/O descriptors. During a context switch, the kernel saves the state of the currently running process into its PCB and restores the saved state of the next scheduled process. Context-switch latency is pure system overhead because no useful user work occurs during the switch.

2. CPU Scheduling Criteria and Algorithms
Schedulers optimize five metrics: CPU utilization (keep the CPU busy), throughput (processes completed per unit time), turnaround time (submission to completion), waiting time (total time spent in the ready queue), and response time (time from request submission until first response).
- First-Come, First-Served (FCFS): Non-preemptive FIFO queue. Simple to implement, but suffers from the convoy effect where short CPU-bound jobs wait behind a long CPU-bound job.
- Shortest Job First (SJF) / Shortest Remaining Time First (SRTF): Provably optimal for minimizing average waiting time. However, future CPU burst lengths cannot be known exactly and must be predicted using exponential averaging.
- Round Robin (RR): Preemptive time-sliced scheduling using a fixed time quantum q. Small q improves responsiveness but increases context-switch overhead; very large q degenerates into FCFS.
- Multilevel Feedback Queue (MLFQ): Allows processes to move between priority queues based on CPU burst behavior, favoring interactive I/O-bound tasks while preventing starvation via aging.

3. Deadlocks and Coffman Conditions
A deadlock occurs when a set of blocked processes each holds a resource and waits to acquire a resource held by another process in the set. Four necessary conditions (Coffman conditions) must hold simultaneously:
1. Mutual Exclusion: At least one resource must be held in a non-sharable mode.
2. Hold and Wait: A process holds at least one resource while waiting for additional resources.
3. No Preemption: Resources cannot be forcibly taken away; they must be released voluntarily.
4. Circular Wait: A closed chain of processes exists where each waits for a resource held by the next.

4. Deadlock Handling Strategies
- Prevention: Invalidate at least one of the four Coffman conditions (e.g., enforce a strict linear ordering of resource types to eliminate circular wait).
- Avoidance (Banker's Algorithm): Dynamically examines resource-allocation state before granting a request to ensure the system remains in a safe state where a safe execution sequence exists.
- Detection and Recovery: Periodically runs a wait-for graph or safety check to detect cycles, then recovers via process termination or resource preemption with rollback.`;

  const words = extractedText.trim().split(/\s+/).length;
  const now = new Date().toISOString();

  return {
    id: `mat_sample_os_${Date.now().toString(36)}`,
    ownerId,
    title: 'Operating Systems: CPU Scheduling & Deadlocks',
    subject: 'Computer Science',
    sourceType: 'TEXT',
    fileName: 'os-scheduling-deadlocks.txt',
    wordCount: words,
    charCount: extractedText.length,
    readingMinutes: Math.max(1, Math.ceil(words / 200)),
    extractedText,
    detectedTopics: [
      'Process States & PCB',
      'CPU Scheduling Algorithms',
      'Round Robin & Quantum Trade-offs',
      'Coffman Deadlock Conditions',
      'Banker’s Algorithm & Prevention',
    ],
    summary: null,
    createdAt: now,
    updatedAt: now,
  };
}
