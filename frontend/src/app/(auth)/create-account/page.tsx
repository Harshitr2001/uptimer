import type { Metadata } from 'next';
import { RegisterForm } from '@/features/auth/AuthForms';

export const metadata: Metadata = { title: 'Create an account' };

export default function CreateAccountPage() {
  return <RegisterForm />;
}
