import { getHairProfile } from '@/features/assessment/data';
import { needsRoutineReview } from '@/features/routines/review';
import {
  isEligible,
  washStages,
  type WashStage,
} from '@/features/recommendations/personalized/plan';
import { evaluateRoutine } from '@/features/evaluation/scoring';
import { frDefinitions } from '@/config/fr-definitions';
import Link from 'next/link';
import { Currents } from '@/components/BrandArt';
import { ProfilePhoto } from '@/components/ProfilePhoto';
import { getProductsForRoutine } from '@/features/catalog/data';
import { listOwnedProducts } from '@/features/inventory/data';
import { swapOwnedProduct } from '@/features/inventory/actions';
import { styleFromRoutine } from '@/features/onboarding/context';
import { styles } from '@/features/onboarding/questions';
import {
  addProgressPhoto,
  saveRoutineDetails,
  selectActiveRoutine,
} from '@/features/routines/actions';
import {
  getActiveRoutine,
  listProgressPhotos,
  listSavedRoutines,
  readRoutine,
} from '@/features/routines/data';
import { signedPhoto } from '@/lib/supabase/media';

export default async function RoutinesPage({
  searchParams,
}: { searchParams?: Promise<{ selected?: string; saved?: string; error?: string }> } = {}) {
  const params = await searchParams;
  const [active, library, owned, profile] = await Promise.all([
    getActiveRoutine(),
    listSavedRoutines(),
    listOwnedProducts(),
    getHairProfile(),
  ]);
  const selected = library.find((routine) => routine.id === params?.selected);
  const routine =
    selected && selected.id !== active?.id
      ? await readRoutine(selected.id)
      : (active ?? (library[0] ? await readRoutine(library[0].id) : null));
  const [products, photoRecords, covers] = await Promise.all([
    routine ? getProductsForRoutine(routine) : [],
    routine ? listProgressPhotos(routine.id) : [],
    Promise.all(
      library.map(async (model) => ({ id: model.id, photo: await signedPhoto(model.cover_path) })),
    ),
  ]);
  const progressPhotos = await Promise.all(
    photoRecords.map(async ({ id, path }) => ({ id, url: await signedPhoto(path) })),
  );
  const evaluation = routine ? evaluateRoutine(routine, products, frDefinitions) : null;
  const byId = new Map(products.map((x) => [x.id, x]));
  const ownedById = new Map(owned.map((x) => [`owned:${x.id}`, x]));
  const style = routine ? styleFromRoutine(routine.targetStyleId) : undefined;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="alerith-title">Routines</h1>
        <Link href="/recommendations" className="alerith-primary">
          Build a routine
        </Link>
      </div>
      {params?.saved && (
        <p role="status" className="alerith-panel alerith-olive">
          Saved. You can find your routines here.
        </p>
      )}
      {params?.error && (
        <p role="alert" className="alerith-error">
          {params.error === 'swap'
            ? 'That product couldn’t be assigned to this step.'
            : 'The change couldn’t be saved.'}
        </p>
      )}
      {!routine && (
        <p className="alerith-panel">Build a routine from the reviewed catalog and save it here.</p>
      )}
      {!!library.length && (
        <div className="grid grid-cols-2 gap-3" aria-label="Saved routines">
          {library.map((model) => {
            const cover = covers.find((entry) => entry.id === model.id)?.photo;
            const styleId = styleFromRoutine(model.target_style_id);
            return (
              <Link
                key={model.id}
                href={`/routines?selected=${model.id}`}
                aria-current={routine?.id === model.id ? 'page' : undefined}
                className="alerith-panel block !p-3"
              >
                {cover ? (
                  <ProfilePhoto src={cover} alt="" cover />
                ) : (
                  <div className="alerith-water rounded-xl">
                    <Currents />
                  </div>
                )}
                <p className="mt-2 break-words font-semibold">{model.name}</p>
                <p className="alerith-muted text-sm">
                  {styleId ? styles[styleId].label : 'Saved routine'}
                  {model.status === 'active' ? ' · Active' : ''}
                </p>
              </Link>
            );
          })}
        </div>
      )}
      {routine && (
        <section className="alerith-panel alerith-water flex flex-col gap-4">
          <div>
            <p className="alerith-label">
              {routine.status === 'active'
                ? 'Active routine'
                : style
                  ? styles[style].label
                  : 'Saved routine'}
            </p>
            <h2 className="mt-2 text-xl font-semibold">{routine.name}</h2>
            {needsRoutineReview(routine, profile) && (
              <p className="text-[var(--butter)] text-sm" role="status">
                Your hair profile changed. Take another look at this routine.
              </p>
            )}
            <p className="alerith-muted mt-2 text-sm">
              Wash cycle: every {routine.washCycleDays} days
            </p>
          </div>
          {routine.status !== 'active' && (
            <form action={selectActiveRoutine.bind(null, routine.id)}>
              <button type="submit" className="alerith-primary">
                Make active
              </button>
            </form>
          )}
          <details className="alerith-panel">
            <summary className="cursor-pointer font-semibold">Edit routine</summary>
            <form className="mt-4 grid gap-3" action={saveRoutineDetails.bind(null, routine.id)}>
              <label>
                Nickname{' '}
                <input
                  name="name"
                  className="alerith-input"
                  defaultValue={routine.name}
                  required
                  maxLength={70}
                />
              </label>
              <label>
                Routine rating{' '}
                <select className="alerith-input" name="rating" defaultValue={routine.rating ?? ''}>
                  <option value="">No rating</option>
                  {[1, 2, 3, 4, 5].map((number) => (
                    <option value={number} key={number}>
                      {number} / 5
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Cover picture{' '}
                <input
                  className="alerith-input"
                  type="file"
                  name="cover"
                  accept="image/jpeg,image/png,image/webp"
                />
              </label>
              <button type="submit" className="alerith-primary">
                Save details
              </button>
            </form>
          </details>
          <ol className="grid gap-4">
            {routine.steps.map((step) => {
              const alternatives = owned.filter(
                (product) =>
                  product.use_for === step.stepType &&
                  !step.assignedProductIds.includes(`owned:${product.id}`) &&
                  (step.stepType !== 'heat_protect' || product.catalog_product_id),
              );
              return (
                <li key={step.id} className="border-t border-[#476571] pt-3">
                  <h3 className="font-semibold capitalize">
                    {step.sequence}. {step.stepType.replaceAll('_', ' ')}
                  </h3>
                  {!step.assignedProductIds.length && (
                    <p className="alerith-muted text-sm">No product assigned</p>
                  )}
                  {step.assignedProductIds.map((id) => {
                    const own = ownedById.get(id);
                    const product = own ?? byId.get(id);
                    const fit = evaluation?.stepEvaluations
                      .find((item) => item.stepId === step.id)
                      ?.productEvaluations.find((item) => item.productId === id)?.evaluation;
                    const label =
                      fit?.rating === 'good_fit'
                        ? 'Good fit'
                        : fit?.rating === 'excellent_fit'
                          ? 'Excellent fit'
                          : fit?.rating === 'weak_fit'
                            ? 'Weak fit'
                            : fit?.rating === 'poor_fit'
                              ? 'Poor fit'
                              : undefined;
                    const note = step.productNotes?.[id] ?? fit?.explanation.userVisibleMessage;
                    const catalog = byId.get(own?.catalog_product_id ?? id);
                    const stage = washStages.find((value: WashStage) => value === step.stepType);
                    const needsReview =
                      profile &&
                      stage &&
                      catalog &&
                      'subtype' in catalog &&
                      !isEligible(
                        profile,
                        catalog as import('@/features/catalog/data').CatalogProduct,
                        stage,
                      );
                    return (
                      <div key={id} className="mt-2 text-sm">
                        <p>{product?.name ?? 'Unknown product'}</p>
                        {!step.productNotes?.[id] && label && (
                          <span className="alerith-label">{label}</span>
                        )}
                        {note && <p className="alerith-muted mt-1 text-sm">{note}</p>}
                        {needsReview && (
                          <div className="mt-2 grid gap-2">
                            <p className="text-[var(--butter)]">
                              Review this pick against your current hair profile.
                            </p>
                            <Link
                              className="alerith-secondary justify-self-start"
                              href={style ? `/recommendations?style=${style}` : '/recommendations'}
                            >
                              Review new recommendations
                            </Link>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {!!alternatives.length && (
                    <form action={swapOwnedProduct.bind(null, step.id)} className="mt-2 grid gap-2">
                      <label className="text-sm">
                        Swap for one you own
                        <select name="product" className="alerith-input" defaultValue="" required>
                          <option value="" disabled>
                            Choose an owned product
                          </option>
                          {alternatives.map((option) => (
                            <option value={option.id} key={option.id}>
                              {option.brand} {option.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button type="submit" className="alerith-secondary">
                        Use my product
                      </button>
                    </form>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      )}
      {routine && (
        <details className="alerith-panel">
          <summary className="cursor-pointer font-semibold">Private progress photos</summary>
          <div className="my-3 grid grid-cols-2 gap-2">
            {progressPhotos.flatMap(({ id, url }) =>
              url ? [<ProfilePhoto key={id} src={url} alt="Routine progress" cover />] : [],
            )}
          </div>
          <form className="grid gap-3" action={addProgressPhoto}>
            <input type="hidden" name="routine" value={routine.id} />
            <label>
              Progress photo{' '}
              <input
                className="alerith-input"
                type="file"
                name="photo"
                accept="image/jpeg,image/png,image/webp"
                required
              />
            </label>
            <button type="submit" className="alerith-secondary">
              Add photo
            </button>
          </form>
        </details>
      )}
    </div>
  );
}
