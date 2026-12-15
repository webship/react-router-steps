@address-book @pages
Feature: The pages of the app
  As a tester of an app built with the framework mode of the router
  I want to know each page is served, rendered and hydrated as it should be
  So that a person gets the page at once, and the app takes it over without a fault

  @critical
  Scenario: The front page is rendered on the server and hydrated
    Given I am on homepage
    When I wait for the page to be ready
    Then I should see a hydrated page
    And the page should be rendered on the server
    And there should be no hydration errors
    And I should see "This is a demo for"

  Scenario: The app runs as a production build
    Given I am on homepage
    Then the site should be served as a production build

  @release-8
  Scenario: The app runs on the current release line
    Given I am on homepage
    Then the page should run on the release "8"

  @release-7
  Scenario: The app runs on the earlier release line, still maintained
    Given I am on homepage
    Then the page should run on the release "7"

  Scenario: The about page is pre-rendered at build time
    Given I am on "/about"
    Then the page should be prerendered
    And I should see a hydrated page
    And I should see "Pending and optimistic UI"

  Scenario: A contact's page is rendered for each request
    Given I am on "/contacts/ivy-example"
    Then the page should not be prerendered
    And I should see a hydrated page
    And I should see "Ivy keeps the garden."
