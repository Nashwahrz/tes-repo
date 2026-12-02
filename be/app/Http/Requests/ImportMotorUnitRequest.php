<?php

namespace App\Http\Requests;

use App\Http\Responses\ImportResponse;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;

class ImportMotorUnitRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'file' => [
                'required',
                'file',
                'extensions:sl,xlsx,xls',
                'max:500',
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'file.required'   => 'File wajib diunggah.',
            'file.file'       => 'Yang diunggah harus berupa berkas file.',
            'file.extensions' => 'Format berkas harus .sl, .xlsx, atau .xls.',
            'file.max'        => 'Ukuran berkas maksimal 500KB.',
        ];
    }

    protected function failedValidation(Validator $validator): void
    {
        throw new HttpResponseException(
            app(ImportResponse::class)->validationError($validator->errors()->toArray())
        );
    }
}
