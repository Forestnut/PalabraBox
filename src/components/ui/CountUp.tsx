import { useCountUp } from '../../hooks/useCountUp'

/** A number that counts up to its value when it appears or changes. */
export function CountUp({ value }: { value: number }) {
  return <>{useCountUp(value)}</>
}
