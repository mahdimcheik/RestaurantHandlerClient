import {
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { form, submit } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom, map, tap } from 'rxjs';
import { MenuDetails, MenuWrite, ProductOptionGroupWrite } from '../../../../core/api/generated';
import { apiErrorMessage } from '../../../../core/http/api-error';
import {
  eurosRule,
  focusFirstInvalid,
  integerRange,
  lengthRule,
  maxAtLeastMin,
  nameRules,
} from '../../../../shared/forms/validation';
import { MenusService } from '../../../../shared/services/menus.service';
import { StoreService } from '../../../../shared/services/store.service';
import { CheckboxField } from '../../../../shared/ui/checkbox-field/checkbox-field';
import { Icon } from '../../../../shared/ui/icon/icon';
import { ImageField } from '../../../../shared/ui/image-field/image-field';
import { ModalDialog } from '../../../../shared/ui/modal-dialog/modal-dialog';
import { OptionGroupLinks } from '../../components/option-group-links/option-group-links';
import { NumberField } from '../../../../shared/ui/number-field/number-field';
import { SelectField } from '../../../../shared/ui/select-field/select-field';
import { TextField } from '../../../../shared/ui/text-field/text-field';
import { TextareaField } from '../../../../shared/ui/textarea-field/textarea-field';
import { centsToInput, parseEuros } from '../../../../shared/utils/money';
import { VAT_RATES } from '../../catalog-options';
import { ArchiveButton } from '../../components/archive-button';
import { MenuSlot } from '../../components/menu-slot/menu-slot';
import { moveItem } from '../../reorder';

interface MenuModel {
  name: string;
  description: string;
  price: string;
  vatRate: string;
  isActive: boolean;
}

const toModel = (menu: MenuDetails | undefined): MenuModel => ({
  name: menu?.name ?? '',
  description: menu?.description ?? '',
  price: menu ? centsToInput(menu.priceCents) : '',
  vatRate: menu ? String(menu.vatRate) : '10',
  isActive: menu?.isActive ?? true,
});

const toWrite = (model: MenuModel): MenuWrite => ({
  name: model.name.trim(),
  description: model.description.trim() || null,
  priceCents: parseEuros(model.price) ?? 0,
  vatRate: Number(model.vatRate),
  isActive: model.isActive,
});

const emptySlot = () => ({ label: '', minChoices: 1, maxChoices: 1 });

/**
 * Création (`/nouveau`) ou modification (`/:id`) d'un menu à prix fixe, de ses emplacements et de
 * ses suppléments (groupes d'options du menu entier).
 * « Enregistrer » (en-tête) envoie les informations puis ce qui a changé dans chaque emplacement ;
 * ajouter, déplacer ou retirer un emplacement est immédiat.
 */
@Component({
  selector: 'app-menu-edit-page',
  imports: [
    RouterLink,
    TextField,
    TextareaField,
    SelectField,
    CheckboxField,
    NumberField,
    ImageField,
    ArchiveButton,
    MenuSlot,
    OptionGroupLinks,
    Icon,
    ModalDialog,
  ],
  templateUrl: './menu-edit-page.html',
})
export class MenuEditPage {
  /** Paramètre de route ; absent pour une création. */
  readonly id = input<string>();

  private readonly menus = inject(MenusService);
  private readonly store = inject(StoreService);
  private readonly router = inject(Router);

  protected readonly vatRates = VAT_RATES;

  private readonly loaded = rxResource({
    params: () => this.id(),
    stream: ({ params: id }) => this.menus.get(id),
  });
  /** Menu affiché : celui chargé, puis celui renvoyé par chaque enregistrement. */
  protected readonly menu = linkedSignal(() => this.loaded.value());
  protected readonly loading = computed(() => this.loaded.isLoading() && !this.menu());
  protected readonly loadError = computed(() =>
    this.loaded.error() ? apiErrorMessage(this.loaded.error()) : '',
  );
  protected readonly archived = computed(() => this.menu()?.isArchived ?? false);
  protected readonly name = computed(() => this.menu()?.name ?? '');

  protected readonly model = linkedSignal(() => toModel(this.loaded.value()));
  protected readonly form = form(this.model, (path) => {
    nameRules(path.name, 128);
    lengthRule(path.description, 1000);
    eurosRule(path.price, { required: true });
  });
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly archiving = signal(false);

  /** Seuls les produits actifs peuvent être proposés dans un menu. */
  protected readonly activeProducts = computed(() =>
    this.store.products.value().filter((product) => product.isActive),
  );
  protected readonly categories = this.store.categories.value;

  protected readonly newSlot = signal(emptySlot());
  protected readonly slotForm = form(this.newSlot, (path) => {
    nameRules(path.label);
    integerRange(path.minChoices, 0, 10);
    integerRange(path.maxChoices, 1, 10);
    maxAtLeastMin(path.maxChoices, path.minChoices);
  });
  protected readonly slotDialogError = signal('');
  protected readonly slotDialog = viewChild(ModalDialog);
  private readonly slots = viewChildren(MenuSlot);
  private readonly groupLinks = viewChild(OptionGroupLinks);
  /** Groupes tels que chargés : l'éditeur garde sa saisie quand le menu affiché change. */
  protected readonly savedGroups = computed(() => this.loaded.value()?.optionGroups);
  protected readonly saving = signal(false);
  protected readonly slotsError = signal('');
  protected readonly slotsNotice = signal('');
  protected readonly movingSlots = signal(false);

  protected readonly uploadImage = (file: File) =>
    this.menus.uploadImage(this.id()!, file).pipe(tap((menu) => this.menu.set(menu)));

  protected readonly removeImage = () =>
    this.menus.removeImage(this.id()!).pipe(tap((menu) => this.menu.set(menu)));

  protected readonly persistGroups = (links: ProductOptionGroupWrite[]) =>
    this.menus.setOptionGroups(this.id()!, links).pipe(
      tap((menu) => this.menu.set(menu)),
      map((menu) => menu.optionGroups),
    );

  constructor() {
    this.store.products.load();
    this.store.categories.load();
  }

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.saving()) {
      return;
    }
    this.error.set('');
    this.notice.set('');
    this.slotsNotice.set('');
    this.saving.set(true);
    try {
      await submit(this.form, {
        action: async () => {
          const id = this.id();
          try {
            if (id) {
              for (const slot of this.slots()) {
                if (!(await slot.validate())) {
                  return undefined;
                }
              }
              if (!(await (this.groupLinks()?.validate() ?? true))) {
                return undefined;
              }
              const updated = await firstValueFrom(this.menus.update(id, toWrite(this.model())));
              this.model.set(toModel(updated));
              if ((await this.saveSlots(updated)) && (await (this.groupLinks()?.save() ?? true))) {
                this.notice.set('Modifications enregistrées.');
              }
            } else {
              const created = await firstValueFrom(this.menus.create(toWrite(this.model())));
              await this.router.navigate(['/gestion/menus', created.id], { replaceUrl: true });
            }
          } catch (error) {
            this.error.set(apiErrorMessage(error));
          }
          return undefined;
        },
        onInvalid: (tree) => focusFirstInvalid(tree),
      });
    } finally {
      this.saving.set(false);
    }
  }

  /**
   * Enregistre les emplacements modifiés, l'un après l'autre ; le menu renvoyé n'est appliqué qu'à
   * la fin pour ne pas effacer la saisie des emplacements suivants.
   */
  private async saveSlots(menu: MenuDetails): Promise<boolean> {
    let latest = menu;
    let ok = true;
    for (const slot of this.slots()) {
      const result = await slot.save();
      if (result === false) {
        ok = false;
        break;
      }
      latest = result ?? latest;
    }
    this.menu.set(latest);
    return ok;
  }

  protected openSlotDialog(): void {
    this.newSlot.set(emptySlot());
    this.slotForm().reset();
    this.slotDialogError.set('');
    this.slotDialog()?.open();
  }

  protected async addSlot(event: Event): Promise<void> {
    event.preventDefault();
    this.slotDialogError.set('');
    this.slotsNotice.set('');
    await submit(this.slotForm, {
      action: async () => {
        const slot = this.newSlot();
        try {
          const updated = await firstValueFrom(
            this.menus.addSlot(this.id()!, { ...slot, label: slot.label.trim() }),
          );
          this.menu.set(updated);
          this.slotDialog()?.close();
          this.slotsNotice.set(`Emplacement « ${slot.label.trim()} » ajouté.`);
        } catch (error) {
          this.slotDialogError.set(apiErrorMessage(error));
        }
        return undefined;
      },
      onInvalid: (tree) => focusFirstInvalid(tree),
    });
  }

  protected async moveSlot(index: number, offset: -1 | 1): Promise<void> {
    const slots = this.menu()?.slots ?? [];
    this.slotsError.set('');
    this.slotsNotice.set('');
    this.movingSlots.set(true);
    try {
      const orderedIds = moveItem(slots, index, offset).map((slot) => slot.id);
      this.menu.set(await firstValueFrom(this.menus.reorderSlots(this.id()!, { orderedIds })));
    } catch (error) {
      this.slotsError.set(apiErrorMessage(error));
      this.loaded.reload();
    } finally {
      this.movingSlots.set(false);
    }
  }

  protected async archive(): Promise<void> {
    this.error.set('');
    this.archiving.set(true);
    try {
      await firstValueFrom(this.menus.remove(this.id()!));
      await this.router.navigate(['/gestion/menus']);
    } catch (error) {
      this.error.set(apiErrorMessage(error));
    } finally {
      this.archiving.set(false);
    }
  }
}
