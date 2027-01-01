require 'xcodeproj'
require 'fileutils'
project_path=ARGV.fetch(0)
source=ARGV.fetch(1)
project=Xcodeproj::Project.open(project_path)
app=project.targets.find {|t| t.name=='App'}
raise 'Missing real app target' unless app
folder=File.join(File.dirname(project_path),'ReminderProofUITests')
FileUtils.mkdir_p(folder)
FileUtils.cp(source,File.join(folder,'ReminderProof.swift'))
group=project.main_group.new_group('ReminderProofUITests','ReminderProofUITests')
file=group.new_file('ReminderProof.swift')
target=project.new_target(:ui_test_bundle,'ReminderProofUITests',:ios,'15.0')
target.add_dependency(app)
target.product_reference.path='ReminderProofUITests.xctest'
target.product_reference.name='ReminderProofUITests.xctest'
project.root_object.attributes['TargetAttributes'] ||= {}
project.root_object.attributes['TargetAttributes'][target.uuid] = {'TestTargetID'=>app.uuid}
target.source_build_phase.add_file_reference(file)
target.build_configurations.each do |config|
  config.build_settings['PRODUCT_NAME']='ReminderProofUITests'
  config.build_settings['PRODUCT_MODULE_NAME']='ReminderProofUITests'
  config.build_settings['SKIP_INSTALL']='YES'
  config.build_settings['PRODUCT_BUNDLE_IDENTIFIER']='com.optimalfighter.training.beta.reminderuitests'
  config.build_settings['GENERATE_INFOPLIST_FILE']='YES'
  config.build_settings['SWIFT_VERSION']='5.0'
  config.build_settings['TEST_TARGET_NAME']='App'
  config.build_settings['TARGETED_DEVICE_FAMILY']='1'
  config.build_settings['CODE_SIGNING_ALLOWED']='NO'
  config.build_settings['CODE_SIGNING_REQUIRED']='NO'
end
project.save
scheme=Xcodeproj::XCScheme.new
scheme.add_build_target(app)
scheme.add_build_target(target,false)
scheme.add_test_target(target)
scheme.set_launch_target(app)
scheme.save_as(project.path,'ReminderProof',true)
