import { forgetGround, paintJob, type PaintJob } from './painter';

const scope = self as unknown as { onmessage: (event: MessageEvent<PaintJob | null>) => void; postMessage: (message: unknown, transfer?: Transferable[]) => void };

scope.onmessage = ({ data }) => {
  if (!data) {
    forgetGround();
    return;
  }
  const image = paintJob(data);
  scope.postMessage({ id: data.id, image }, [image.data.buffer]);
};
