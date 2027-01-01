import { toast } from 'sonner';
import { errorMessage } from './errors';

/** Runs an action and reports how it went. Returns whether it worked. */
export async function withToast(action: () => Promise<unknown>, success: string): Promise<boolean> {
  try {
    await action();
    toast.success(success);
    return true;
  } catch (error) {
    toast.error(errorMessage(error));
    return false;
  }
}
