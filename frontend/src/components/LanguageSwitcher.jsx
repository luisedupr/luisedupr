import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Globe, ChevronDown, Check } from "lucide-react";
import { Button } from "./ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { languages } from "../i18n/translations";

export const LanguageSwitcher = ({ variant = "default" }) => {
  const { i18n } = useTranslation();
  const currentLang = languages.find(l => l.code === i18n.language) || languages[0];

  const changeLanguage = (langCode) => {
    i18n.changeLanguage(langCode);
    localStorage.setItem("i18nextLng", langCode);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button 
          variant="ghost" 
          className={`gap-2 ${variant === "compact" ? "h-9 px-3" : "h-10 px-4"} text-gray-300 hover:text-white hover:bg-[#1e1e24]`}
          data-testid="language-switcher"
        >
          <Globe className="w-4 h-4" />
          <span className={variant === "compact" ? "hidden sm:inline" : ""}>
            {currentLang.flag} {currentLang.name}
          </span>
          <ChevronDown className="w-3 h-3 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent 
        align="end" 
        className="bg-[#121217] border-[#27272a] min-w-[160px]"
      >
        {languages.map((lang) => (
          <DropdownMenuItem
            key={lang.code}
            onClick={() => changeLanguage(lang.code)}
            className={`flex items-center justify-between cursor-pointer text-gray-300 hover:text-white hover:bg-[#1e1e24] ${
              i18n.language === lang.code ? "text-purple-400" : ""
            }`}
            data-testid={`lang-${lang.code}`}
          >
            <span className="flex items-center gap-2">
              <span>{lang.flag}</span>
              <span>{lang.name}</span>
            </span>
            {i18n.language === lang.code && (
              <Check className="w-4 h-4 text-purple-400" />
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default LanguageSwitcher;
