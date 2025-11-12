import { fake } from "Fixtures/fake";
import { commonSelectors } from "Selectors/common";
import { instanceAllUsersText } from "Texts/superAdminText";
import { usersText } from "Texts/manageUsers";
import { instanceSettingsText } from "Texts/eeCommon";
import {
  instanceSettingsSelector,
  commonEeSelectors,
} from "Selectors/eeCommon";
import { instanceAllUsersSelectors } from "Selectors/superAdminSelectors";
import { onboardingSelectors } from "Selectors/onboarding";
import {
  openAllUsersPage,
  verifyUserRow,
  openArchiveUserModal,
  openEditUserModal,
} from "Support/utils/superAdminAllUsers";
import {
  allowPersonalWorkspace,
  openInstanceSettings,
} from "Support/utils/platform/eeCommon";

const randomUser = () => {
  const firstName = fake.firstName.toLowerCase().replace(/[^a-z]/g, "");
  const email = fake.email.toLowerCase().replace(/[^a-z0-9@.]/g, "");
  return { firstName, email };
};

const loginAsUser = (email, password = usersText.password) => {
  cy.visit("/");
  cy.clearAndType(onboardingSelectors.signupEmailInput, email);
  cy.clearAndType(onboardingSelectors.loginPasswordInput, password);
  cy.get(onboardingSelectors.signInButton).click();
};

describe("Instance Settings - All Users functionality", () => {
  beforeEach(() => {
    cy.defaultWorkspaceLogin();
    cy.skipWalkthrough?.();
  });

  it("archives via workspace modal then edit modal and validates login restrictions", () => {
    const user = randomUser();
    cy.apiFullUserOnboarding(user.firstName, user.email);

    // confirm instance settings icon absent for workspace user
    cy.apiLogin(user.email, usersText.password);
    cy.visit("/");
    cy.get(commonSelectors.settingsIcon).should("not.exist");

    // login back as superadmin and open All Users page
    cy.defaultWorkspaceLogin();
    openAllUsersPage();
    cy.clearAndType(commonSelectors.inputUserSearch, user.email);
    verifyUserRow(user.firstName, user.email, "workspace", usersText.activeStatus);

    // archive workspace membership via view modal
    cy.get(instanceSettingsSelector.viewButton(user.firstName)).click();
    cy.get(instanceSettingsSelector.userStatusChangeButton).first().click();
    cy.verifyToastMessage(commonSelectors.toastMessage, usersText.archivedToast);
    cy.get(commonSelectors.modalCloseButton).click();

    // ensure status still active (only workspace membership archived)
    verifyUserRow(user.firstName, user.email, "workspace", usersText.activeStatus);

    // login as user should see workspace restriction
    loginAsUser(user.email);
    cy.verifyToastMessage(
      commonSelectors.toastMessage,
      "User is not assigned to any workspaces"
    );

    // archive user from edit modal
    cy.defaultWorkspaceLogin();
    openAllUsersPage();
    cy.clearAndType(commonSelectors.inputUserSearch, user.email);
    openEditUserModal(user.email);
    cy.get(instanceAllUsersSelectors.archiveUserButton).click();
    cy.get(commonSelectors.confirmationButton).click();
    cy.verifyToastMessage(commonSelectors.toastMessage, usersText.archivedToast);

    verifyUserRow(user.firstName, user.email, "workspace", usersText.archivedStatus);

    // archived user cannot login to instance
    loginAsUser(user.email);
    cy.verifyToastMessage(
      commonSelectors.toastMessage,
      instanceAllUsersText.userArchivedToast
    );
  });

  it("toggles allow personal workspace via API and validates impact", () => {
    const user = randomUser();
    cy.apiFullUserOnboarding(user.firstName, user.email);

    // disable personal workspace creation
    allowPersonalWorkspace(false);
    cy.defaultWorkspaceLogin();
    openInstanceSettings();
    cy.contains(instanceSettingsText.pageTitle).should("be.visible");
    cy.get(instanceSettingsSelector.manageInstanceSettings).click();
    cy.get(instanceSettingsSelector.allowWorkspaceToggle)
      .first()
      .should("not.be.checked");

    // user should fail login due to no workspaces
    loginAsUser(user.email);
    cy.verifyToastMessage(
      commonSelectors.toastMessage,
      "User is not assigned to any workspaces"
    );

    // re-enable and confirm workspace created on login
    allowPersonalWorkspace(true);
    loginAsUser(user.email);
    cy.get(commonSelectors.workspaceName).should("contain", "workspace");
  });

  it("promotes user to superadmin and manages password login", () => {
    const user = randomUser();
    cy.apiFullUserOnboarding(user.firstName, user.email);

    cy.defaultWorkspaceLogin();
    openAllUsersPage();
    cy.clearAndType(commonSelectors.inputUserSearch, user.email);
    openEditUserModal(user.email);
    cy.get(instanceSettingsSelector.superAdminToggle).check({ force: true });
    cy.get(instanceAllUsersSelectors.updateButton).click();
    cy.verifyToastMessage(commonSelectors.toastMessage, instanceSettingsText.editModalTitle);

    // login as promoted superadmin and disable password login
    cy.apiLogin(user.email, usersText.password);
    cy.visit("/");
    cy.get(commonSelectors.settingsIcon).click();
    cy.get(commonSelectors.manageSSOOption).click();
    cy.get(commonSelectors.settingsIcon).should("exist");
    cy.get('[data-cy="password-enable-toggle"]').click({ force: true });
    cy.get(commonSelectors.confirmationButton).click();
    cy.verifyToastMessage(
      commonSelectors.toastMessage,
      "Password login is disabled for the organization"
    );

    // logout and ensure password login blocked
    cy.apiLogout();
    loginAsUser(user.email);
    cy.verifyToastMessage(
      commonSelectors.toastMessage,
      "Password login is disabled for the organization"
    );
  });
});
