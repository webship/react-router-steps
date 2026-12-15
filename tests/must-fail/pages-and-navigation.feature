@must-fail
Feature: Assertions that must fail: pages and navigation
  Each scenario asserts something that is not true on the test app. Its steps before the last one
  pass; the last one must fail, with the message its description announces and a hint.

  Scenario: A page that is not hydrated
    Fails with: Expected the page to show only the server's HTML, but the app has hydrated it
    Given I am on homepage
    Then I should not see a hydrated page

  Scenario: The wrong way of serving the app
    Fails with: Expected the site to be served by the development server, but it is served as a production build
    Given I am on homepage
    Then the site should be served by the development server

  Scenario: The wrong release
    Fails with: Expected the page to run on the release 6, but it runs on
    Given I am on homepage
    Then the page should run on the release "6"

  Scenario: A page rendered for the request taken for a pre-rendered one
    Fails with: to be pre-rendered, but the server rendered it for this request
    Given I am on "/contacts/ivy-example"
    Then the page should be prerendered

  Scenario: A link that is not the current page
    Fails with: Expected the link "Oak Example" to be marked as the current page, but it is not
    Given I am on "/contacts/ivy-example"
    Then the link "Oak Example" should be marked as the current page

  Scenario: A link that is not pending
    Fails with: Expected the link "Oak Example" (/contacts/oak-example) to be pending, but the router is idle
    Given I am on "/contacts/ivy-example"
    Then the link "Oak Example" should be pending

  Scenario: A link that does not exist
    Fails with: Expected a link "Birch Example", but the page has none
    Given I am on homepage
    When I click the link "Birch Example" without a full page reload

  Scenario: A loading state where none is shown
    Fails with: Expected a part of the page to show its loading state
    Given I am on homepage
    Then a part of the page should show its loading state

  Scenario: A link followed on the client taken for a replaced history entry
    Fails with: to replace the history entry, but it added one
    Given I am on homepage
    When I click the link "Ivy Example" without a full page reload
    Then the last change of the address should replace the history entry
