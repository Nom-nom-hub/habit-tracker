import React from "react";
import "./App.css";
import HabitApp from "./components/HabitApp";
import { Toaster } from "./components/ui/toaster";

function App() {
  return (
    <div className="App">
      <HabitApp />
      <Toaster />
    </div>
  );
}

export default App;