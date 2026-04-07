// LLM-INPUT-BARRIER: provides PiiSanitizerService — the single LLM-input
// scrubber for the worker process. Marked @Global so any feature module can
// inject it without re-importing.

import { Global, Module } from '@nestjs/common';
import { PiiSanitizerService } from './pii-sanitizer.service';

@Global()
@Module({
  providers: [PiiSanitizerService],
  exports: [PiiSanitizerService],
})
export class PiiSanitizerModule {}
