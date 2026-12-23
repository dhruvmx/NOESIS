import { runTask, type Task } from "./analysis.ts";
self.onmessage = ({ data }: { data: Task }) => {
  try {
    self.postMessage({ result: runTask(data) });
  } catch (e) {
    self.postMessage({ error: (e as Error).message });
  }
};
