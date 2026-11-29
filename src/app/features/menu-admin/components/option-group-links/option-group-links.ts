import { Component, computed, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { applyEach, form } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { firstValueFrom, Observable } from 'rxjs';
import { OptionGroupDetails, ProductOptionGroupWrite } from '../../../../core/api/generated';
import { apiErrorMessage } from '../../../../core/http/api-error';
import { integerRange, maxAtLeastMin, validateForm } from '../../../../shared/forms/validation';
import { StoreService } from '../../../../shared/services/store.service';
import { CheckboxField } from '../../../../shared/ui/checkbox-field/checkbox-field';
import { Icon } from '../../../../shared/ui/icon/icon';
import { ModalDialog } from '../../../../shared/ui/modal-dialog/modal-dialog';
import { NumberField } from '../../../../shared/ui/number-field/number-field';
import { moveItem } from '../../reorder';
import { MoveButtons } from '../move-buttons';

/** Groupe proposé ; les nombres ne sont envoyés que s'ils sont propres au produit ou au menu. */
interface GroupLinkModel {
  id: string;
  custom: boolean;
  minChoices: number;
  maxChoices: number;
}

const toLink = (group: OptionGroupDetails): GroupLinkModel => {
  const rules = group.productRules ?? group;
  return {
    id: group.id,
    custom: group.productRules != null,
    minChoices: rules.minChoices,
    maxChoices: rules.maxChoices,
  };
};

const toLinkWrite = (link: GroupLinkModel): ProductOptionGroupWrite => ({
  optionGroupId: link.id,
  rules: link.custom ? { minChoices: link.minChoices, maxChoices: link.maxChoices } : undefined,
});

const toLinks = (groups: readonly OptionGroupDetails[] | undefined) => ({
  links: groups?.map(toLink) ?? [],
});

/**
 * Groupes d'options partagés proposés sur un produit ou un menu : ordre, bornes propres, ajout par
 * un dialogue. L'enregistrement est déclenché par la fiche (`validate`, puis `save`), qui fournit
 * l'appel à l'API (`persist`).
 */
@Component({
  selector: 'app-option-group-links',
  imports: [RouterLink, Icon, CheckboxField, NumberField, MoveButtons, ModalDialog],
  templateUrl: './option-group-links.html',
})
export class OptionGroupLinks {
  private readonly store = inject(StoreService);

  /** « ce produit », « ce menu » : complète les phrases de la rubrique. */
  readonly owner = input.required<string>();
  /** Groupes tels qu'enregistrés. */
  readonly groups = input<readonly OptionGroupDetails[]>();
  /** Enregistre la liste ; renvoie les groupes enregistrés. */
  readonly persist =
    input.required<
      (links: ProductOptionGroupWrite[]) => Observable<readonly OptionGroupDetails[]>
    >();

  protected readonly groupLinks = linkedSignal(() => toLinks(this.groups()));
  protected readonly groupsForm = form(this.groupLinks, (path) => {
    applyEach(path.links, (link) => {
      integerRange(link.minChoices, 0, 20);
      integerRange(link.maxChoices, 1, 20);
      maxAtLeastMin(link.maxChoices, link.minChoices);
    });
  });
  /** Liste telle qu'enregistrée, pour n'envoyer que si elle a changé. */
  private readonly saved = linkedSignal(() => toLinks(this.groups()));

  protected readonly groupsById = computed(
    () => new Map(this.store.optionGroups.value().map((group) => [group.id, group])),
  );
  protected readonly availableGroups = computed(() => {
    const used = new Set(this.groupLinks().links.map((link) => link.id));
    return this.store.optionGroups.value().filter((group) => !used.has(group.id));
  });
  protected readonly groupToAdd = signal('');
  protected readonly error = signal('');
  protected readonly dialog = viewChild(ModalDialog);

  constructor() {
    this.store.optionGroups.load();
  }

  /** Saisie valide (bornes propres) ; met en évidence les erreurs sinon. */
  validate(): Promise<boolean> {
    return validateForm(this.groupsForm);
  }

  /** Enregistre la liste si elle a changé (saisie déjà validée) ; faux si l'API refuse. */
  async save(): Promise<boolean> {
    this.error.set('');
    if (JSON.stringify(this.groupLinks()) === JSON.stringify(this.saved())) {
      return true;
    }
    try {
      const updated = await firstValueFrom(
        this.persist()(this.groupLinks().links.map(toLinkWrite)),
      );
      const links = toLinks(updated);
      this.groupLinks.set(links);
      this.saved.set(links);
      return true;
    } catch (error) {
      this.error.set(apiErrorMessage(error));
      return false;
    }
  }

  protected openDialog(): void {
    this.groupToAdd.set('');
    this.dialog()?.open();
  }

  protected addGroup(): void {
    const group = this.groupsById().get(this.groupToAdd());
    if (group) {
      this.updateLinks((links) => [...links, toLink({ ...group, productRules: undefined })]);
      this.groupToAdd.set('');
      this.dialog()?.close();
    }
  }

  protected moveGroup(index: number, offset: -1 | 1): void {
    this.updateLinks((links) => moveItem(links, index, offset));
  }

  protected removeGroup(index: number): void {
    this.updateLinks((links) => links.filter((_, i) => i !== index));
  }

  private updateLinks(change: (links: GroupLinkModel[]) => GroupLinkModel[]): void {
    this.groupLinks.update((model) => ({ links: change(model.links) }));
  }
}
