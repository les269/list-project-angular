import { inject, Injectable } from '@angular/core';
import { ExtractionRule } from '../model';
import { createExtractionCondition } from '../util/extraction-condition';
import { ValuePipelineFormService } from './value-pipeline-form.service';

@Injectable({ providedIn: 'root' })
export class ExtractionRuleFormService {
  private readonly pipelines = inject(ValuePipelineFormService);

  createRule(data?: Partial<ExtractionRule>) {
    return {
      seq: data?.seq ?? 0,
      key: data?.key ?? '',
      selector: data?.selector ?? '',
      jsonPath: data?.jsonPath ?? '',
      pipelines: (data?.pipelines ?? []).map(p =>
        this.pipelines.createValuePipeline(p)
      ),
      conditionValue: createExtractionCondition(data?.conditionValue),
    };
  }
}
