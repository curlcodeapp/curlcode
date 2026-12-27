'use client';

import { useState } from 'react';
import { isProductSubtype, productSubtypes } from './subtypes';
import {
  stageLabels,
  washStages,
  type WashStage,
} from '@/features/recommendations/personalized/plan';

export function ProductRoleFields({
  initialSubtype = '',
  initialStage = 'cleanse',
  fixedStage,
}: {
  initialSubtype?: string;
  initialStage?: WashStage;
  fixedStage?: WashStage;
}) {
  const [stage, setStage] = useState(initialStage);
  return (
    <>
      <label>
        Product subtype
        <select
          className="alerith-input"
          name="subtype"
          defaultValue={initialSubtype}
          onChange={(event) => {
            if (!fixedStage && isProductSubtype(event.target.value))
              setStage(productSubtypes[event.target.value][1]);
          }}
        >
          <option value="">Choose if you’re entering a product by hand</option>
          {Object.entries(productSubtypes).map(([id, [label]]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {fixedStage ? (
        <input type="hidden" name="useFor" value={fixedStage} />
      ) : (
        <label>
          Step you use it in
          <select
            className="alerith-input"
            name="useFor"
            value={stage}
            onChange={(event) => setStage(event.target.value as WashStage)}
          >
            {washStages.map((id) => (
              <option key={id} value={id}>
                {stageLabels[id]}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}
