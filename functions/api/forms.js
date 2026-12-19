// Cloudflare Pages Function: receives every website form at /api/forms. The logic lives in server/forms-core.mjs.
import { handleForm } from '../../server/forms-core.mjs';

export const onRequest = context => handleForm({ request: context.request, env: context.env });
