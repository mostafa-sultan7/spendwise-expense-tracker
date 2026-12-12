import { usePreference } from '@/hooks/usePreference';
import { DEFAULT_CURRENCY, getCurrency } from '@/lib/money';

export function useCurrency() {
  const [code, setCode, ready] = usePreference<string>('currency', DEFAULT_CURRENCY);
  return { currency: getCurrency(code), code, setCode, ready };
}

/** Monthly budget in minor units (0 = not set). */
export function useMonthlyBudget() {
  const [budget, setBudget, ready] = usePreference<number>('monthlyBudget', 0);
  return { budget, setBudget, ready };
}

export function useOnboardingDone() {
  return usePreference<boolean>('onboardingDone', false);
}
