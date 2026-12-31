use std::process::ExitCode;

fn main() -> ExitCode {
    jsonforms_builder_host::configure().run()
}
