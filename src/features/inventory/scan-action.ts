'use server';

// External image recognition is intentionally unavailable in the live app.
export async function readProductLabel(_form: FormData): Promise<{query?:string;error?:string}> {
  return {error:'Search by brand and product name. If the product is missing, submit it for review.'};
}
