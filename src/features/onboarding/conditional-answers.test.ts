import {describe,it,expect} from 'vitest';
import {normalizeConditionalAnswers,dependentQuestions,questions,relevantQuestion} from './questions';
describe('dependent profile questions',()=>{
 it('clears avoidance purpose when ingredient preferences are removed',()=>{expect(normalizeConditionalAnswers({allergies:['none'],avoidanceMode:'allergy'},'allergies').avoidanceMode).toBe('na');});
 it('requires a new purpose after adding an ingredient',()=>{const a=normalizeConditionalAnswers({allergies:['fragrance'],avoidanceMode:'na'},'allergies');expect(a.avoidanceMode).toBeUndefined();expect(dependentQuestions('allergies',a)).toEqual(['avoidanceMode']);});
 it('resets treatment questions when no treatment remains',()=>{const a=normalizeConditionalAnswers({treatments:['none'],treatedLength:'some',currentTexture:'1',treatmentWhen:'recent'},'treatments');expect(a.treatedLength).toBe('na');expect(a.currentTexture).toBe('na');expect(a.treatmentWhen).toBe('na');});
 it('skips attachment questions for occasional extensions',()=>{const a=normalizeConditionalAnswers({styles:['knotless_braids'],extensionInstalled:'occasional'});expect(a.extensionMethod).toBe('na');expect(relevantQuestion(questions.find(q=>q.key==='extensionFiber')!,a)).toBe(false);});
});