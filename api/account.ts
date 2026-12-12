import { defaultDeps } from './_lib/deps';
import { handleAccount } from './_lib/handlers';

export default {
  fetch(request: Request) {
    return handleAccount(request, defaultDeps());
  },
};
