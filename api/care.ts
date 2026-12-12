import { defaultDeps } from './_lib/deps';
import { handleCare } from './_lib/handlers';

export default {
  fetch(request: Request) {
    return handleCare(request, defaultDeps());
  },
};
