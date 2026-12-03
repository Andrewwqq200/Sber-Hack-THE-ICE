import type { PaymentNotice } from '../api/home';
import { showInAppToast } from '../components/Motion';

// The browser displays an animated slide-down in-app notification banner.
export async function showSystemNotice(notice: PaymentNotice & { kind?: string }) {
  showInAppToast(notice);
}
