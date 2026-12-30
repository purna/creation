import d1_1 from '../data/examples/d1-1.json'
import d1_2 from '../data/examples/d1-2.json'
import d1_3 from '../data/examples/d1-3.json'
import d1_4 from '../data/examples/d1-4.json'
import d1_5 from '../data/examples/d1-5.json'
import d1_6 from '../data/examples/d1-6.json'
import d1_7 from '../data/examples/d1-7.json'
import d2_1 from '../data/examples/d2-1.json'
import d2_2 from '../data/examples/d2-2.json'
import d2_3 from '../data/examples/d2-3.json'
import d2_4 from '../data/examples/d2-4.json'
import d2_5 from '../data/examples/d2-5.json'
import d2_6 from '../data/examples/d2-6.json'
import d2_7 from '../data/examples/d2-7.json'
import d2_8 from '../data/examples/d2-8.json'
import d3_1 from '../data/examples/d3-1.json'
import d3_2 from '../data/examples/d3-2.json'
import d3_3 from '../data/examples/d3-3.json'
import d3_4 from '../data/examples/d3-4.json'
import d3_5 from '../data/examples/d3-5.json'
import d3_6 from '../data/examples/d3-6.json'
import d3_7 from '../data/examples/d3-7.json'
import d3_8 from '../data/examples/d3-8.json'
import d3_9 from '../data/examples/d3-9.json'
import d3_10 from '../data/examples/d3-10.json'
import d3_11 from '../data/examples/d3-11.json'
import d3_12 from '../data/examples/d3-12.json'
import d4_1 from '../data/examples/d4-1.json'
import d4_2 from '../data/examples/d4-2.json'
import d4_3 from '../data/examples/d4-3.json'
import d4_4 from '../data/examples/d4-4.json'
import d4_5 from '../data/examples/d4-5.json'
import d4_6 from '../data/examples/d4-6.json'
import d4_7 from '../data/examples/d4-7.json'
import d4_8 from '../data/examples/d4-8.json'
import d4_9 from '../data/examples/d4-9.json'
import d4_10 from '../data/examples/d4-10.json'
import d4_11 from '../data/examples/d4-11.json'
import d4_12 from '../data/examples/d4-12.json'
import d5_1 from '../data/examples/d5-1.json'
import d5_2 from '../data/examples/d5-2.json'
import d5_3 from '../data/examples/d5-3.json'
import d5_4 from '../data/examples/d5-4.json'
import d5_5 from '../data/examples/d5-5.json'
import d5_6 from '../data/examples/d5-6.json'
import d5_7 from '../data/examples/d5-7.json'
import d5_8 from '../data/examples/d5-8.json'
import d5_9 from '../data/examples/d5-9.json'
import d5_10 from '../data/examples/d5-10.json'
import d5_11 from '../data/examples/d5-11.json'
import d5_12 from '../data/examples/d5-12.json'
import d6_1 from '../data/examples/d6-1.json'
import d6_2 from '../data/examples/d6-2.json'
import d6_3 from '../data/examples/d6-3.json'
import d6_4 from '../data/examples/d6-4.json'
import d6_5 from '../data/examples/d6-5.json'
import d6_6 from '../data/examples/d6-6.json'
import d6_7 from '../data/examples/d6-7.json'
import d6_8 from '../data/examples/d6-8.json'
import d6_9 from '../data/examples/d6-9.json'
import d6_10 from '../data/examples/d6-10.json'
import d6_11 from '../data/examples/d6-11.json'
import d6_12 from '../data/examples/d6-12.json'
import d6_13 from '../data/examples/d6-13.json'
import d6_14 from '../data/examples/d6-14.json'
type Criterion = { id: string; required: boolean; levels?: number[]; description: string }
type ExampleFile = {
  id: string
  day: number
  criteria: Criterion[]
  minimumRequired: { level2: number; level3: number }
  examples: { name: string; inputs: Record<string, number> }[]
}
// Static imports are supported by both Vite and OneJS.
const files = [
  d1_1,
  d1_2,
  d1_3,
  d1_4,
  d1_5,
  d1_6,
  d1_7,
  d2_1,
  d2_2,
  d2_3,
  d2_4,
  d2_5,
  d2_6,
  d2_7,
  d2_8,
  d3_1,
  d3_2,
  d3_3,
  d3_4,
  d3_5,
  d3_6,
  d3_7,
  d3_8,
  d3_9,
  d3_10,
  d3_11,
  d3_12,
  d4_1,
  d4_2,
  d4_3,
  d4_4,
  d4_5,
  d4_6,
  d4_7,
  d4_8,
  d4_9,
  d4_10,
  d4_11,
  d4_12,
  d5_1,
  d5_2,
  d5_3,
  d5_4,
  d5_5,
  d5_6,
  d5_7,
  d5_8,
  d5_9,
  d5_10,
  d5_11,
  d5_12,
  d6_1,
  d6_2,
  d6_3,
  d6_4,
  d6_5,
  d6_6,
  d6_7,
  d6_8,
  d6_9,
  d6_10,
  d6_11,
  d6_12,
  d6_13,
  d6_14,
] as unknown as ExampleFile[]
const registry = new Map<string, ExampleFile>(files.map(file => [file.id, file]))
export function challengeExample(id: string) {
  return registry.get(id)
}
export function challengeCriteria(id: string, level: 2 | 3, results: Record<string, boolean>) {
  const spec = registry.get(id)
  if (!spec)
    return {
      passed: false,
      reason: 'Challenge criteria JSON missing',
      passedCount: 0,
      requiredCount: 0,
    }
  const required = spec.criteria.filter(c => c.required && (!c.levels || c.levels.includes(level)))
  const passedCount = required.filter(c => results[c.id] === true).length
  const requiredCount = level === 2 ? spec.minimumRequired.level2 : spec.minimumRequired.level3
  return {
    passed: required.length === requiredCount && passedCount === requiredCount,
    passedCount,
    requiredCount,
    reason: passedCount + '/' + requiredCount + ' required criteria passed',
  }
}

