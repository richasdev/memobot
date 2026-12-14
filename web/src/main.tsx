import { render } from "solid-js/web";
import App from "./ui/App";
import "./ui/styles.css";
import "./ui/theme.css";
import "./ui/palette.css";
import "./ui/motion.css";
import "./ui/intro.css";

render(() => <App />, document.getElementById("root")!);
