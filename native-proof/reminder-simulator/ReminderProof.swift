import XCTest
final class ReminderProofUITests: XCTestCase {
    func testActualReminderPermissionAndLifecycle() {
        continueAfterFailure=false
        let app=XCUIApplication(bundleIdentifier:"com.optimalfighter.training.beta")
        let system=XCUIApplication(bundleIdentifier:"com.apple.springboard")
        var allowed=false
        addUIInterruptionMonitor(withDescription:"Notification permission"){alert in
            let allow=alert.buttons["Allow"]
            if allow.exists {allow.tap();allowed=true;return true}
            return false
        }
        app.launch()
        let deadline=Date().addingTimeInterval(120)
        while Date()<deadline {
            if app.staticTexts["Native reminder proof passed"].exists {XCTAssertTrue(allowed,"Actual notification permission prompt was tapped");return}
            if app.staticTexts["Native reminder proof failed"].exists {XCTFail("Native proof driver reported failure");return}
            for button in [system.alerts.buttons["Allow"],system.buttons["Allow"],app.alerts.buttons["Allow"]] {
                if button.exists && button.isHittable {
                    button.tap();allowed=true;break
                }
            }
            // Some simulator versions present the alert as an interruption.
            if system.alerts.firstMatch.exists && !allowed {app.tap()}
            RunLoop.current.run(until:Date().addingTimeInterval(0.5))
        }
        XCTFail("Native reminder lifecycle did not complete")
    }
}
