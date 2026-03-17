
import { importAI } from './ai/import';
import { documentsAI } from './ai/documents';
import { variantiAI } from './ai/varianti';
import { creAI } from './ai/cre';

export const GeminiService = {
  // 1. SMART IMPORT
  analyzeDocumentForForm: importAI.analyzeDocumentForForm,

  // 2. GENERATORE VERBALI & ODS
  generateDocument: documentsAI.generateDocument,

  // 3. GENERATORE VARIANTI
  generateVarianteDocumentazione: variantiAI.generateVarianteDocumentazione,

  // 4. GENERAZIONE FIRMA (Pass-through if needed, otherwise client-side handled usually)
  generateSignature: async (signatureBase64: string): Promise<string> => {
      return signatureBase64;
  },

  // 5. CRE: GENERAZIONE DETERMINISTICA
  generateCRE_Documents: creAI.generateCRE_Documents
};
