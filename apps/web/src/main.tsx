import { createRoot } from "react-dom/client"
import { HelloWorld } from "@/components/hcai-ui/hello-world"

const App = () => <HelloWorld />

createRoot(document.getElementById("app")!).render(<HelloWorld />)
